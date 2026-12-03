import ctypes
from datetime import datetime
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.error
import urllib.request

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
DEFAULT_BRANCH = "main"


def enable_ansi():
    if os.name == "nt":
        os.system("")
        try:
            kernel32 = ctypes.windll.kernel32
            handle = kernel32.GetStdHandle(-11)
            mode = ctypes.c_ulong()
            if kernel32.GetConsoleMode(handle, ctypes.byref(mode)):
                kernel32.SetConsoleMode(handle, mode.value | 0x0004)
        except Exception:
            pass


RESET = "\033[0m"
BOLD = "\033[1m"
DIM = "\033[2m"
LIME = "\033[92m"
CYAN = "\033[96m"
YELLOW = "\033[93m"
RED = "\033[91m"
WHITE = "\033[97m"


def log(tag: str, color: str, msg: str):
    print(f"{color}{BOLD}[{tag}]{RESET} {msg}", flush=True)


def run_git(args: list[str], capture: bool = False, check: bool = True) -> subprocess.CompletedProcess:
    return subprocess.run(
        ["git", *args],
        cwd=ROOT_DIR,
        text=True,
        encoding="utf-8",
        errors="replace",
        capture_output=capture,
        check=check,
    )


def sanitize_repo_name(folder_name: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "-", folder_name.strip()).strip("-")
    return cleaned or "AquaSmart-AI"


def browser_github_login(force_browser_prompt: bool = False) -> tuple[str, str]:
    """
    Uses Git Credential Manager (bundled with Git for Windows) to open the browser
    for GitHub OAuth sign-in and return (username, oauth_token).
    """
    if force_browser_prompt:
        subprocess.run(
            ["git", "credential", "reject"],
            cwd=ROOT_DIR,
            input="protocol=https\nhost=github.com\n\n",
            text=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )

    env = os.environ.copy()
    env["GCM_INTERACTIVE"] = "always"
    env["GCM_PROVIDER"] = "github"

    log("GITHUB", CYAN, "Opening browser for GitHub login credentials (if not yet signed in)...")
    proc = subprocess.run(
        ["git", "credential", "fill"],
        cwd=ROOT_DIR,
        input="protocol=https\nhost=github.com\n\n",
        text=True,
        capture_output=True,
        env=env,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"GitHub login cancelled or failed: {proc.stderr.strip()}")

    creds = {}
    for line in proc.stdout.splitlines():
        if "=" in line:
            k, v = line.split("=", 1)
            creds[k.strip()] = v.strip()

    token = creds.get("password", "")
    username = creds.get("username", "")
    if not token:
        raise RuntimeError("No GitHub token returned from browser authentication.")
    return username, token


def github_api(method: str, path: str, token: str, body: dict | None = None) -> tuple[int, dict]:
    url = f"https://api.github.com{path}"
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(
        url,
        data=data,
        method=method,
        headers={
            "Accept": "application/vnd.github+json",
            "Authorization": f"Bearer {token}",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "AquaSmart-AI-Git-Sync",
            **({"Content-Type": "application/json"} if data is not None else {}),
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            raw = resp.read().decode("utf-8")
            return resp.status, (json.loads(raw) if raw else {})
    except urllib.error.HTTPError as err:
        raw = err.read().decode("utf-8", errors="replace")
        try:
            parsed = json.loads(raw)
        except Exception:
            parsed = {"message": raw}
        return err.code, parsed


def ensure_authenticated_user(force_browser_prompt: bool) -> tuple[str, str, dict]:
    username, token = browser_github_login(force_browser_prompt=force_browser_prompt)
    status, user_info = github_api("GET", "/user", token)
    if status == 401:
        log("GITHUB", YELLOW, "Saved GitHub token expired — launching browser login...")
        username, token = browser_github_login(force_browser_prompt=True)
        status, user_info = github_api("GET", "/user", token)
    if status != 200:
        raise RuntimeError(
            f"GitHub API authentication failed (HTTP {status}): {user_info.get('message', '')}"
        )
    return user_info.get("login") or username, token, user_info


def ensure_repo_exists(owner: str, repo_name: str, token: str, is_private: bool = False) -> str:
    status, repo_data = github_api("GET", f"/repos/{owner}/{repo_name}", token)
    if status == 200:
        log("GITHUB", LIME, f"Found existing repository: {WHITE}https://github.com/{owner}/{repo_name}{RESET}")
        return repo_data["clone_url"]

    if status != 404:
        raise RuntimeError(
            f"Could not check repository {owner}/{repo_name} (HTTP {status}): {repo_data.get('message', '')}"
        )

    log("GITHUB", CYAN, f"Repository '{repo_name}' does not exist — creating it on GitHub...")
    create_status, created = github_api(
        "POST",
        "/user/repos",
        token,
        body={
            "name": repo_name,
            "description": "AquaSmart AI - Intelligent Irrigation Scheduler (React + Vite + Flask + SQLAlchemy)",
            "private": is_private,
            "auto_init": False,
        },
    )
    if create_status not in (200, 201):
        raise RuntimeError(
            f"Failed to create repository '{repo_name}' (HTTP {create_status}): {created.get('message', '')}"
        )
    log("GITHUB", LIME, f"Created repository: {WHITE}{created['html_url']}{RESET}")
    return created["clone_url"]


def ensure_git_identity(user_info: dict, fallback_login: str):
    name_res = run_git(["config", "--get", "user.name"], capture=True, check=False)
    email_res = run_git(["config", "--get", "user.email"], capture=True, check=False)

    if not name_res.stdout.strip():
        gh_name = (user_info.get("name") or fallback_login).strip()
        run_git(["config", "user.name", gh_name])
        log("GIT", DIM, f"Set local git user.name = {gh_name}")

    if not email_res.stdout.strip():
        gh_email = (
            user_info.get("email")
            or f"{user_info.get('id', '0')}+{fallback_login}@users.noreply.github.com"
        ).strip()
        run_git(["config", "user.email", gh_email])
        log("GIT", DIM, f"Set local git user.email = {gh_email}")


def get_origin_url() -> str:
    res = run_git(["remote", "get-url", "origin"], capture=True, check=False)
    return res.stdout.strip() if res.returncode == 0 else ""


def main():
    enable_ansi()
    print(f"{LIME}{BOLD}\n  AquaSmart AI — GitHub Repository Sync & Incremental Push{RESET}\n")

    if not shutil.which("git"):
        log("ERROR", RED, "Git is not installed or not in PATH.")
        sys.exit(1)

    project_folder = os.path.basename(ROOT_DIR)
    repo_name = sanitize_repo_name(project_folder)
    is_git_repo = os.path.isdir(os.path.join(ROOT_DIR, ".git"))
    origin_url = get_origin_url() if is_git_repo else ""
    first_time_setup = not is_git_repo or not origin_url

    if first_time_setup:
        log("INIT", CYAN, f"First-time GitHub setup for project '{project_folder}' -> repo '{repo_name}'")
        # Force browser login on first setup so the user explicitly logs into their target GitHub account
        owner, token, user_info = ensure_authenticated_user(force_browser_prompt=True)
        log("GITHUB", LIME, f"Authenticated as @{owner}")

        vis = input(f"{CYAN}Create '{repo_name}' as [P]ublic or pri[V]ate? (Enter = Public): {RESET}").strip().lower()
        is_private = vis == "v"

        clone_url = ensure_repo_exists(owner, repo_name, token, is_private=is_private)

        if not is_git_repo:
            run_git(["init", "-b", DEFAULT_BRANCH])
            log("GIT", LIME, f"Initialized local git repository on branch '{DEFAULT_BRANCH}'.")
        else:
            run_git(["branch", "-M", DEFAULT_BRANCH], check=False)

        ensure_git_identity(user_info, owner)

        if origin_url:
            run_git(["remote", "set-url", "origin", clone_url])
        else:
            run_git(["remote", "add", "origin", clone_url])
        log("GIT", LIME, f"Linked remote origin -> {clone_url}")
    else:
        log("SYNC", CYAN, f"Detected existing GitHub remote: {origin_url}")
        # Verify credential silently first; opens browser only if missing/expired
        owner, _token, user_info = ensure_authenticated_user(force_browser_prompt=False)
        ensure_git_identity(user_info, owner)
        log("GITHUB", LIME, f"Authenticated as @{owner} (incremental update mode)")

    recover_incomplete_git_ops()

    # Check working tree status so unchanged files are NOT re-uploaded
    status_res = run_git(["status", "--porcelain"], capture=True)
    changes = [line for line in status_res.stdout.splitlines() if line.strip()]

    if not changes:
        log("GIT", YELLOW, "No modified or new files detected.")
        if has_unpushed_commits(DEFAULT_BRANCH):
            log("PUSH", CYAN, "Pushing unpushed local commits to GitHub...")
            push_branch_with_sync(DEFAULT_BRANCH)
            final_url = get_origin_url().removesuffix(".git")
            print(f"\n{LIME}{BOLD}  SUCCESS! Pending commits pushed to: {WHITE}{final_url}{RESET}\n")
        else:
            log("DONE", LIME, "Repository is already up to date on GitHub. Nothing to upload.")
        return

    print(f"\n{CYAN}{BOLD}Changed files to commit ({len(changes)}):{RESET}")
    for line in changes[:25]:
        print(f"  {DIM}{line}{RESET}")
    if len(changes) > 25:
        print(f"  {DIM}... and {len(changes) - 25} more files{RESET}")
    print()

    default_msg = (
        f"Initial commit: {project_folder}"
        if first_time_setup
        else f"Update {project_folder} ({datetime.now().strftime('%Y-%m-%d %H:%M')})"
    )
    user_msg = input(f"{CYAN}Commit message (Enter = '{default_msg}'): {RESET}").strip()
    commit_msg = user_msg or default_msg

    log("GIT", CYAN, "Staging changed files (git add -A)...")
    run_git(["add", "-A"])

    log("GIT", CYAN, f"Committing changes: \"{commit_msg}\"")
    run_git(["commit", "-m", commit_msg])

    log("PUSH", CYAN, f"Pushing incremental delta to origin/{DEFAULT_BRANCH}...")
    push_branch_with_sync(DEFAULT_BRANCH)

    final_url = get_origin_url().removesuffix(".git")
    print(f"\n{LIME}{BOLD}  SUCCESS! Project changes pushed to: {WHITE}{final_url}{RESET}\n")


def recover_incomplete_git_ops():
    """Abort any interrupted rebase or merge left behind by an earlier failed sync."""
    git_dir = os.path.join(ROOT_DIR, ".git")
    if os.path.exists(os.path.join(git_dir, "rebase-merge")) or os.path.exists(
        os.path.join(git_dir, "rebase-apply")
    ):
        log("GIT", YELLOW, "Recovering from an interrupted rebase...")
        run_git(["rebase", "--abort"], capture=True, check=False)
    if os.path.exists(os.path.join(git_dir, "MERGE_HEAD")):
        log("GIT", YELLOW, "Recovering from an interrupted merge...")
        run_git(["merge", "--abort"], capture=True, check=False)


def _fetch_remote_branch(branch: str):
    """Fetch origin/<branch>, refreshing browser auth if GitHub rejects credentials."""
    fetch_proc = run_git(["fetch", "origin", branch], capture=True, check=False)
    if fetch_proc.returncode == 0:
        return
    err_text = (fetch_proc.stderr or "") + "\n" + (fetch_proc.stdout or "")
    if "couldn't find remote ref" in err_text.lower() or "does not appear to be a git repository" in err_text.lower():
        return
    if any(tok in err_text for tok in ("401", "403", "Authentication failed", "Logon failed", "could not read Username")):
        log("GITHUB", YELLOW, "GitHub credentials expired — launching browser login...")
        ensure_authenticated_user(force_browser_prompt=True)
        run_git(["fetch", "origin", branch], capture=True, check=False)


def has_unpushed_commits(branch: str) -> bool:
    """Return True if local HEAD has commits not yet on origin/<branch>."""
    if run_git(["rev-parse", "--verify", "HEAD"], capture=True, check=False).returncode != 0:
        return False
    _fetch_remote_branch(branch)
    if run_git(["rev-parse", "--verify", f"origin/{branch}"], capture=True, check=False).returncode != 0:
        return True
    ahead = run_git(["rev-list", "--count", f"origin/{branch}..HEAD"], capture=True, check=False)
    return int((ahead.stdout or "0").strip() or "0") > 0


def _resolve_merge_keeping_ours():
    """Complete a conflicted merge by keeping local project files on unmerged paths."""
    unmerged = run_git(["diff", "--name-only", "--diff-filter=U"], capture=True, check=False)
    for rel_path in [p.strip() for p in (unmerged.stdout or "").splitlines() if p.strip()]:
        in_head = run_git(["cat-file", "-e", f"HEAD:{rel_path}"], capture=True, check=False)
        if in_head.returncode == 0:
            run_git(["checkout", "--ours", "--", rel_path], capture=True, check=False)
            run_git(["add", "--", rel_path], capture=True, check=False)
        else:
            run_git(["rm", "-f", "--", rel_path], capture=True, check=False)
    commit_res = run_git(["commit", "--no-edit"], capture=True, check=False)
    if commit_res.returncode != 0:
        run_git(["merge", "--abort"], capture=True, check=False)
        raise RuntimeError(
            f"Could not auto-reconcile remote changes cleanly:\n{commit_res.stderr or commit_res.stdout}"
        )


def sync_with_remote(branch: str):
    """Fetch origin/<branch> and rebase or merge remote commits cleanly before pushing."""
    _fetch_remote_branch(branch)
    if run_git(["rev-parse", "--verify", f"origin/{branch}"], capture=True, check=False).returncode != 0:
        return

    behind_proc = run_git(["rev-list", "--count", f"HEAD..origin/{branch}"], capture=True, check=False)
    behind_count = int((behind_proc.stdout or "0").strip() or "0")
    if behind_count == 0:
        return

    log("SYNC", YELLOW, f"Remote origin/{branch} is ahead by {behind_count} commit(s). Reconciling before push...")
    common_base = run_git(["merge-base", "HEAD", f"origin/{branch}"], capture=True, check=False)

    if common_base.returncode == 0:
        rebase_proc = run_git(["pull", "--rebase", "--autostash", "origin", branch], capture=True, check=False)
        if rebase_proc.returncode == 0:
            log("SYNC", LIME, "Rebased local commits cleanly onto latest GitHub branch.")
            return
        run_git(["rebase", "--abort"], capture=True, check=False)
        merge_proc = run_git(["merge", f"origin/{branch}", "--no-edit", "-X", "ours"], capture=True, check=False)
    else:
        merge_proc = run_git(
            ["merge", f"origin/{branch}", "--allow-unrelated-histories", "--no-edit", "-X", "ours"],
            capture=True,
            check=False,
        )

    if merge_proc.returncode != 0:
        _resolve_merge_keeping_ours()
    log("SYNC", LIME, "Synced with remote GitHub history (local project changes preserved).")


def push_branch_with_sync(branch: str):
    """Sync with remote and push <branch>, retrying once if GitHub moved or auth expired."""
    sync_with_remote(branch)
    push_proc = run_git(["push", "-u", "origin", branch], capture=True, check=False)
    if push_proc.returncode == 0:
        if push_proc.stderr:
            print(push_proc.stderr.strip())
        return

    err_text = (push_proc.stderr or "") + "\n" + (push_proc.stdout or "")
    if any(tok in err_text for tok in ("401", "403", "Authentication failed", "Permission", "Logon failed", "could not read Username")):
        log("WARN", YELLOW, "GitHub authorization required — opening browser login...")
        ensure_authenticated_user(force_browser_prompt=True)

    if "fetch first" in err_text.lower() or "non-fast-forward" in err_text.lower() or "rejected" in err_text.lower():
        sync_with_remote(branch)

    retry_proc = run_git(["push", "-u", "origin", branch], capture=True, check=False)
    if retry_proc.returncode != 0:
        raise RuntimeError(
            f"Git push failed after syncing with remote:\n{(retry_proc.stderr or retry_proc.stdout).strip()}"
        )
    if retry_proc.stderr:
        print(retry_proc.stderr.strip())


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print(f"\n{YELLOW}[CANCELLED]{RESET} GitHub sync cancelled by user.")
    except Exception as exc:
        print(f"\n{RED}[ERROR]{RESET} {exc}")
        sys.exit(1)
