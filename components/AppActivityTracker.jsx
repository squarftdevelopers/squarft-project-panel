import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { usePathname } from 'expo-router';
import { useSelector } from 'react-redux';
import { postAppActivity } from '../services/appActivityApi';

export default function AppActivityTracker() {
    const token = useSelector((state) => state.auth.token);
    const pathname = usePathname();
    const route = useRef('');
    const queue = useRef(Promise.resolve());

    useEffect(() => {
        route.current = pathname || '';
    }, [pathname]);

    useEffect(() => {
        if (!token) return undefined;
        let appState = AppState.currentState;
        const send = (endpoint, data = {}) => {
            queue.current = queue.current
                .then(() => postAppActivity(token, endpoint, data))
                .catch((error) => {
                    console.warn(`[APP ACTIVITY] Unable to record ${endpoint}:`, error.message);
                });
        };

        if (appState === 'active') send('heartbeat');
        const timer = setInterval(() => {
            if (appState === 'active') send('heartbeat');
        }, 60000);
        const subscription = AppState.addEventListener('change', nextState => {
            if (nextState === 'active' && appState !== 'active') {
                send('heartbeat');
                if (route.current) send('screen-event', { screen: `/${route.current.replace(/^\/+/, '')}` });
            } else if (appState === 'active' && nextState !== 'active') {
                send('session-end');
            }
            appState = nextState;
        });

        return () => {
            clearInterval(timer);
            subscription.remove();
            if (appState === 'active') send('session-end');
        };
    }, [token]);

    useEffect(() => {
        if (!token || AppState.currentState !== 'active' || !pathname) return;
        queue.current = queue.current
            .then(() => postAppActivity(token, 'screen-event', { screen: `/${pathname.replace(/^\/+/, '')}` }))
            .catch((error) => {
                console.warn('[APP ACTIVITY] Unable to record screen event:', error.message);
            });
    }, [token, pathname]);

    return null;
}
