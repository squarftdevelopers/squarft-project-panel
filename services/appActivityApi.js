import api from './api';

export function postAppActivity(token, endpoint, data = {}) {
    return api.post(`/api/v1/app-activity/${endpoint}`, data, {
        headers: { Authorization: `Bearer ${token}` },
    });
}
