import Constants from 'expo-constants';

/**
 * Backend base URL. Set EXPO_PUBLIC_API_URL in mobile/.env.local for local development.
 * A phone or simulator cannot reach 127.0.0.1 on your PC: use your PC's LAN IP
 * (e.g. http://192.168.1.20:8787) for a real iPhone, and localhost only for the iOS simulator.
 */
const fromEnv = process.env.EXPO_PUBLIC_API_URL;
const fromExtra = (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl;

export const API_BASE_URL = (fromEnv || fromExtra || 'http://localhost:8787').replace(/\/$/, '');
