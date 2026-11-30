import axios from 'axios';

export const apiUrl = import.meta.env.VITE_API_URL || `${import.meta.env.BASE_URL}api`;

export const api = axios.create({
    baseURL: apiUrl,
    withCredentials: true,
});
