import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import axios from 'axios';

const AuthContext = createContext();

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    // Register request interceptor once (prevents leak across renders)
    useEffect(() => {
        const interceptorId = axios.interceptors.request.use(
            (config) => {
                const token = localStorage.getItem('token');
                if (token) {
                    config.headers.Authorization = `Bearer ${token}`;
                }
                return config;
            },
            (error) => Promise.reject(error)
        );
        return () => axios.interceptors.request.eject(interceptorId);
    }, []);

    const persistSession = useCallback((token, userData) => {
        if (token) localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(userData));
        setUser(userData);
    }, []);

    const logout = useCallback(() => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setUser(null);
    }, []);

    const refreshUser = useCallback(async () => {
        const token = localStorage.getItem('token');
        if (!token) return null;
        try {
            const res = await axios.get(`${API_URL}/auth/me`);
            persistSession(null, res.data);
            return res.data;
        } catch {
            logout();
            return null;
        }
    }, [persistSession, logout]);

    useEffect(() => {
        const init = async () => {
            const token = localStorage.getItem('token');
            const storedUser = localStorage.getItem('user');
            if (token && storedUser) {
                try {
                    setUser(JSON.parse(storedUser));
                    await refreshUser();
                } catch {
                    logout();
                }
            }
            setLoading(false);
        };
        init();
    }, [refreshUser, logout]);

    const login = async (email, password) => {
        const res = await axios.post(`${API_URL}/auth/login`, { email, password });
        persistSession(res.data.token, res.data.user);
        return res.data.user;
    };

    const register = async (payload) => {
        const res = await axios.post(`${API_URL}/auth/register`, payload);
        persistSession(res.data.token, res.data.user);
        return res.data.user;
    };

    return (
        <AuthContext.Provider value={{ user, setUser, login, register, logout, refreshUser, loading }}>
            {!loading && children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
