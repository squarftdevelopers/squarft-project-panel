import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter, useSegments } from "expo-router";
import { useDispatch, useSelector } from "react-redux";
import AppLoadingScreen from "./AppLoadingScreen";
import AppUpdateChecker from "./AppUpdateChecker";
import { fetchDeveloperKyc } from "../store/slices/authSlice";

export const isApprovedStatus = (status) => ['approved', 'verified'].includes(String(status || '').toLowerCase());
export const isReviewStatus = (status) => ['under_review'].includes(String(status || '').toLowerCase());
export const normalizeKycStatus = (kyc) => {
  const status = String(
    kyc?.verification_status || kyc?.kyc_status || kyc?.approval_status || kyc?.status || 'missing'
  ).toLowerCase();
  // Upload creates a pending draft. Only submission sends it for review.
  return ['submitted', 'in_review'].includes(status) ? 'under_review' : status;
};

const KycAccess = createContext(null);
export const useKycAccess = () => useContext(KycAccess);

export function KycAccessGate({ children }) {
    const router = useRouter();
    const segments = useSegments();
    const dispatch = useDispatch();
    const { authChecked, isLoggedIn, token } = useSelector(state => state.auth);
    const [result, setResult] = useState(null);
    const [ready, setReady] = useState(false);
    const onKyc = segments.includes("kyc");
    const protectedRoute = segments.length > 0 && segments[0] !== "(auth)" && !onKyc;
    const session = authChecked && isLoggedIn && token;
    const checked = Boolean(session && result?.session === session);
    const approved = checked && isApprovedStatus(normalizeKycStatus(result.data));
    const required = checked && !approved;
    const checking = !authChecked || !segments.length ||
        (session && protectedRoute && !approved) || (required && onKyc && !ready);

    const readKyc = useCallback(async () => {
        return await dispatch(fetchDeveloperKyc()).unwrap();
    }, [dispatch]);

    const recordKyc = useCallback(data => {
        setResult({ session, data });
    }, [session]);

    // Discard the previous account's documents before rendering another session.
    if (result && result.session !== session) setResult(null);
    if (ready && !onKyc) setReady(false);

    useEffect(() => {
        if (!session || !protectedRoute || checked) return;
        let active = true;
        readKyc().then(data => {
            if (active) recordKyc(data);
        }).catch(() => {
            // Keep access locked and let the KYC screen retry the request.
            if (active) setResult({ session, failed: true });
        });
        return () => { active = false; };
    }, [session, protectedRoute, checked, readKyc, recordKyc]);

    useEffect(() => {
        if (protectedRoute && required) {
            router.replace({ pathname: "/(screens)/kyc", params: { required: "1" } });
        }
    }, [protectedRoute, required, router]);

    return (
        <KycAccess.Provider value={{ approved, required, result: checked ? result : null, readKyc, recordKyc, setReady }}>
            {children}
            {checking && (
                <AppLoadingScreen
                    style={{
                        position: 'absolute',
                        top: 0,
                        right: 0,
                        bottom: 0,
                        left: 0,
                        zIndex: 10000,
                        elevation: 10000,
                    }}
                />
            )}
            <AppUpdateChecker enabled={!checking && !onKyc} />
        </KycAccess.Provider>
    );
}
