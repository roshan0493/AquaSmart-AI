import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import LandingPage from './pages/Landing/LandingPage';
import DashboardLayout from './layouts/DashboardLayout';
import DashboardOverview from './pages/Dashboard/DashboardOverview';
import FarmsPage from './pages/Farms/FarmsPage';
import CropsPage from './pages/Crops/CropsPage';
import SoilMonitoringPage from './pages/SoilMonitoring/SoilMonitoringPage';
import IrrigationSchedulerPage from './pages/Irrigation/IrrigationSchedulerPage';
import WeatherInsightsPage from './pages/Weather/WeatherInsightsPage';
import WaterAnalyticsPage from './pages/Analytics/WaterAnalyticsPage';
import SettingsPage from './pages/Settings/SettingsPage';
import KrishiMitraChat from './components/common/KrishiMitraChat';

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/dashboard" element={<DashboardLayout />}>
            <Route index element={<DashboardOverview />} />
            <Route path="farms" element={<FarmsPage />} />
            <Route path="crops" element={<CropsPage />} />
            <Route path="soil" element={<SoilMonitoringPage />} />
            <Route path="irrigation" element={<IrrigationSchedulerPage />} />
            <Route path="weather" element={<WeatherInsightsPage />} />
            <Route path="analytics" element={<WaterAnalyticsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <KrishiMitraChat />
      </BrowserRouter>
    </AppProvider>
  );
}
