import ctypes
import os
import shutil
import socket
import subprocess
import sys
import threading
import time
import urllib.request
import webbrowser

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.join(ROOT_DIR, "backend")
FRONTEND_DIR = os.path.join(ROOT_DIR, "frontend")

BACKEND_URL = "http://127.0.0.1:5000/api/health"
FRONTEND_URL = "http://localhost:5173/"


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


# ANSI Color Palette (AquaSmart Forest + Lime + Cyan)
RESET = "\033[0m"
BOLD = "\033[1m"
DIM = "\033[2m"
LIME = "\033[92m"
EMERALD = "\033[32m"
CYAN = "\033[96m"
YELLOW = "\033[93m"
RED = "\033[91m"
WHITE = "\033[97m"


def log(tag: str, color: str, msg: str):
    print(f"{color}{BOLD}[{tag}]{RESET} {msg}", flush=True)


def print_banner():
    print(f"{LIME}{BOLD}")
    print(r"    ___                        _____                      __     ___    ____ ")
    print(r"   /   | ____ ___  ______ _   / ___/____ ___  ____ ______/ /_   /   |  /  _/ ")
    print(r"  / /| |/ __ `/ / / / __ `/   \__ \/ __ `__ \/ __ `/ ___/ __/  / /| |  / /   ")
    print(r" / ___ / /_/ / /_/ / /_/ /   ___/ / / / / / / /_/ / /  / /_   / ___ |_/ /    ")
    print(r"/_/  |_\__, /\__,_/\__,_/   /____/_/ /_/ /_/\__,_/_/   \__/  /_/  |_/___/     ")
    print(r"         /_/                                                                 ")
    print(f"{RESET}{EMERALD}{BOLD}  Intelligent Irrigation Scheduler · Full-Stack Single-Terminal Launcher{RESET}")
    print(f"{DIM}  Smarter Watering. Healthier Crops. Sustainable Farming.{RESET}\n")


def port_open(host: str, port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.5)
        return s.connect_ex((host, port)) == 0


def wait_http_ready(url: str, timeout_s: float = 30.0) -> bool:
    deadline = time.monotonic() + timeout_s
    while time.monotonic() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1.5) as resp:
                if resp.status < 400:
                    return True
        except Exception:
            time.sleep(0.4)
    return False


def stream_output(proc: subprocess.Popen, tag: str, color: str):
    if proc.stdout is None:
        return
    try:
        for line in iter(proc.stdout.readline, ""):
            if not line:
                break
            cleaned = line.rstrip("\r\n")
            if cleaned:
                print(f"{color}[{tag}]{RESET} {cleaned}", flush=True)
    except Exception:
        pass


def ensure_dependencies():
    venv_python = os.path.join(BACKEND_DIR, ".venv", "Scripts", "python.exe")
    if not os.path.exists(venv_python):
        log("SETUP", YELLOW, "Creating Python virtual environment in backend\\.venv ...")
        subprocess.run([sys.executable, "-m", "venv", os.path.join(BACKEND_DIR, ".venv")], check=True)
        pip_exe = os.path.join(BACKEND_DIR, ".venv", "Scripts", "pip.exe")
        log("SETUP", YELLOW, "Installing backend requirements...")
        subprocess.run([pip_exe, "install", "-r", os.path.join(BACKEND_DIR, "requirements.txt")], check=True)

    node_modules = os.path.join(FRONTEND_DIR, "node_modules")
    npm_cmd = shutil.which("npm.cmd") or shutil.which("npm")
    if not npm_cmd:
        log("ERROR", RED, "npm was not found in PATH. Please install Node.js 18+.")
        sys.exit(1)
    if not os.path.exists(node_modules):
        log("SETUP", YELLOW, "Installing frontend npm dependencies...")
        subprocess.run([npm_cmd, "install"], cwd=FRONTEND_DIR, check=True)

    return venv_python, npm_cmd


def main():
    enable_ansi()
    print_banner()

    venv_python, npm_cmd = ensure_dependencies()
    processes: list[subprocess.Popen] = []

    try:
        if port_open("127.0.0.1", 5000):
            log("BACKEND", YELLOW, "Port 5000 already active — reusing running Flask API.")
        else:
            log("BACKEND", CYAN, "Starting Flask + SQLAlchemy API server on http://127.0.0.1:5000 ...")
            env_backend = os.environ.copy()
            env_backend["PYTHONUNBUFFERED"] = "1"
            env_backend["FLASK_USE_RELOADER"] = "false"
            backend_proc = subprocess.Popen(
                [venv_python, "run.py"],
                cwd=BACKEND_DIR,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                encoding="utf-8",
                errors="replace",
                env=env_backend,
            )
            processes.append(backend_proc)
            threading.Thread(
                target=stream_output, args=(backend_proc, "BACKEND", CYAN), daemon=True
            ).start()

        if port_open("127.0.0.1", 5173):
            log("FRONTEND", YELLOW, "Port 5173 already active — reusing running Vite server.")
        else:
            log("FRONTEND", LIME, "Starting Vite React dev server on http://localhost:5173 ...")
            frontend_proc = subprocess.Popen(
                [npm_cmd, "run", "dev", "--", "--port", "5173"],
                cwd=FRONTEND_DIR,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                encoding="utf-8",
                errors="replace",
            )
            processes.append(frontend_proc)
            threading.Thread(
                target=stream_output, args=(frontend_proc, "FRONTEND", LIME), daemon=True
            ).start()

        log("LAUNCHER", EMERALD, "Waiting for Flask API & Vite dev server to become ready...")
        api_ready = wait_http_ready(BACKEND_URL, timeout_s=25.0)
        ui_ready = wait_http_ready(FRONTEND_URL, timeout_s=25.0)

        print()
        if api_ready:
            log("READY", CYAN, f"Backend API Online  -> {WHITE}http://127.0.0.1:5000/api/health{RESET}")
        else:
            log("WARN", YELLOW, "Backend health check timed out (Frontend Demo Mode remains available).")

        if ui_ready:
            log("READY", LIME, f"Animated Landing UI -> {WHITE}http://localhost:5173/{RESET}")
            log("READY", LIME, f"SaaS Dashboard UI   -> {WHITE}http://localhost:5173/dashboard{RESET}")
        else:
            log("WARN", YELLOW, "Frontend dev server is still warming up...")

        print(f"\n{LIME}{BOLD}  Launching http://localhost:5173/ (Animated Experience A) in browser...{RESET}")
        print(f"{DIM}  Press Ctrl+C in this window to stop all AquaSmart AI services.{RESET}\n")

        if "--no-browser" not in sys.argv:
            webbrowser.open(FRONTEND_URL)

        if not processes:
            log("LAUNCHER", YELLOW, "Services were already running externally. Press Ctrl+C to exit.")
            while True:
                time.sleep(1)

        while True:
            for p in processes:
                if p.poll() is not None:
                    log("LAUNCHER", YELLOW, f"A child process exited with code {p.returncode}.")
                    return
            time.sleep(0.8)

    except KeyboardInterrupt:
        print(f"\n{YELLOW}{BOLD}[LAUNCHER]{RESET} Shutting down AquaSmart AI servers...")
    finally:
        for p in processes:
            if p.poll() is None:
                if os.name == "nt":
                    subprocess.run(
                        ["taskkill", "/F", "/T", "/PID", str(p.pid)],
                        stdout=subprocess.DEVNULL,
                        stderr=subprocess.DEVNULL,
                    )
                else:
                    p.terminate()
        for p in processes:
            try:
                p.wait(timeout=3)
            except subprocess.TimeoutExpired:
                p.kill()
        log("LAUNCHER", EMERALD, "All services stopped cleanly.")


if __name__ == "__main__":
    main()
