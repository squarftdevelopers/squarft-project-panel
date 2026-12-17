import { pickUpload } from "../../utils/pickUpload";
import React, { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Image,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    RefreshControl,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Redirect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { fetchDeveloperKyc, submitDeveloperKyc, uploadDeveloperKyc } from '../../store/slices/authSlice';
import ImageLightbox from '../../components/ImageLightbox';

const isApprovedStatus = (status) => ['verified', 'approved'].includes(String(status || '').toLowerCase());
const isReviewStatus = (status) => ['pending', 'submitted', 'under_review', 'in_review'].includes(String(status || '').toLowerCase());

const UploadBox = ({ label, value, existingUrl, icon, onPress, onRemove, onPreview, useCamera, disabled }) => (
    <View style={styles.fieldBlock}>
        <Text style={styles.label}>{label}</Text>
        {value || existingUrl ? (
            <View style={styles.uploadedCard}>
                <View style={styles.fileRow}>
                    <View style={styles.fileIcon}>
                        <MaterialCommunityIcons name={useCamera ? 'camera' : 'file-image-outline'} size={20} color="#4A43EC" />
                    </View>
                    <Text style={styles.fileName} numberOfLines={1}>
                        {value?.fileName || 'Document uploaded'}
                    </Text>
                    {value ? (
                        <Pressable disabled={disabled} onPress={onRemove} style={styles.removeButton}>
                            <Ionicons name="trash-outline" size={18} color="#DC2626" />
                        </Pressable>
                    ) : !disabled ? (
                        <Pressable disabled={disabled} onPress={onPress} style={styles.replaceButton}>
                            <Text style={styles.replaceText}>Replace</Text>
                        </Pressable>
                    ) : (
                        <View style={styles.verifiedBadge}>
                            <MaterialCommunityIcons name="check-decagram" size={15} color="#15803D" />
                            <Text style={styles.verifiedBadgeText}>Verified</Text>
                        </View>
                    )}
                </View>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`View ${label} full size`}
                    onPress={() => onPreview?.(value?.uri || existingUrl)}
                    style={styles.previewButton}
                >
                    <Image source={{ uri: value?.uri || existingUrl }} style={styles.preview} resizeMode="contain" />
                    <View style={styles.previewHint}>
                        <MaterialCommunityIcons name="magnify-plus-outline" size={15} color="#FFFFFF" />
                        <Text style={styles.previewHintText}>View full size</Text>
                    </View>
                </Pressable>
            </View>
        ) : (
            <Pressable disabled={disabled} onPress={onPress} style={styles.uploadBox}>
                <View style={styles.uploadIcon}>
                    <MaterialCommunityIcons name={icon} size={28} color="#4A43EC" />
                </View>
                <Text style={styles.uploadTitle}>{useCamera ? 'Take Selfie or Upload' : 'Upload Image'}</Text>
                <Text style={styles.uploadHint}>JPG, PNG, or WEBP · Maximum 5 MB</Text>
            </Pressable>
        )}
    </View>
);

const statusMeta = {
    verified: {
        icon: 'check-decagram-outline',
        color: '#16A34A',
        bg: '#DCFCE7',
        title: 'KYC Approved',
        message: 'Your KYC is approved. You can continue using the project panel.',
        action: 'Continue to App',
    },
    under_review: {
        icon: 'clock-outline',
        color: '#CA8A04',
        bg: '#FEF9C3',
        title: 'KYC Under Review',
        message: 'Your documents are submitted. App access will unlock after admin approval.',
        action: 'Refresh Status',
    },
};

export default function KycScreen() {
    const dispatch = useDispatch();
    const { token, kyc, kycStatus, kycLoading, kycInitialized } = useSelector((state) => state.auth);
    const submittingRef = useRef(false);

    const [profilePhoto, setProfilePhoto] = useState(null);
    const [aadharFront, setAadharFront] = useState(null);
    const [aadharBack, setAadharBack] = useState(null);
    const [panCard, setPanCard] = useState(null);
    const [aadharNumber, setAadharNumber] = useState('');
    const [panNumber, setPanNumber] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [previewImage, setPreviewImage] = useState(null);

    const onRefresh = async () => {
        if (refreshing) return;
        setRefreshing(true);
        try {
            await dispatch(fetchDeveloperKyc()).unwrap();
        } catch (_error) {
            // ignore
        } finally {
            setRefreshing(false);
        }
    };

    useEffect(() => {
        dispatch(fetchDeveloperKyc());
    }, [dispatch]);

    useEffect(() => {
        if (!kyc) return;
        setAadharNumber(kyc.aadhar_number || '');
        setPanNumber(kyc.pan_number || '');
    }, [kyc]);

  const pickIdentityImage = async (setter) => {
    const result = await pickUpload({ allowsEditing: true, quality: 0.8 });
    if (!result.canceled && result.assets?.[0]) setter(result.assets[0]);
  };

    const pickImage = async (setter, useCamera = false) => {
        if (submittingRef.current) return;
        try {
            const permission = useCamera
                ? await ImagePicker.requestCameraPermissionsAsync()
                : await ImagePicker.requestMediaLibraryPermissionsAsync();

            if (permission.status !== 'granted') {
                Alert.alert('Permission Needed', useCamera ? 'Camera permission is required.' : 'Photo library permission is required.');
                return;
            }

            const result = useCamera
                ? await ImagePicker.launchCameraAsync({
                    cameraType: ImagePicker.CameraType.front,
                    allowsEditing: true,
                    quality: 0.8,
                })
                : await ImagePicker.launchImageLibraryAsync({
                    mediaTypes: ['images'],
                    allowsEditing: true,
                    quality: 0.8,
                });

            if (!result.canceled && result.assets?.[0]) {
                const asset = result.assets[0];
                if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) {
                    Alert.alert('Image Too Large', 'Please select an image smaller than 5 MB.');
                    return;
                }
                setter(asset);
            }
        } catch (error) {
            Alert.alert('Unable to Open Photo', error?.message || 'Please try again.');
        }
    };

    const pickSelfie = (setter) => {
        Alert.alert(
            'Profile Photo',
            'Take a new selfie or upload one from your gallery.',
            [
                { text: 'Take Selfie', onPress: () => pickImage(setter, true) },
                { text: 'Upload from Gallery', onPress: () => pickImage(setter, false) },
                { text: 'Cancel', style: 'cancel' },
            ],
        );
    };

    const handleSubmit = async () => {
        if (submittingRef.current || !token) return;
        const needsProfile = !profilePhoto && !kyc?.profile_photo_url;
        const needsAadharFront = !aadharFront && !kyc?.aadhar_front_url;
        const needsAadharBack = !aadharBack && !kyc?.aadhar_back_url;
        const needsPan = !panCard && !kyc?.pan_card_url;
        const cleanAadhar = aadharNumber.replace(/\D/g, '');
        const cleanPan = panNumber.trim().toUpperCase();

        if (needsProfile || needsAadharFront || needsAadharBack || needsPan) {
            Alert.alert('Incomplete KYC', 'Please upload profile photo, Aadhaar front, Aadhaar back, and PAN card.');
            return;
        }

        if (cleanAadhar.length !== 12) {
            Alert.alert('Invalid Aadhaar', 'Please enter a valid 12 digit Aadhaar number.');
            return;
        }

        if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(cleanPan)) {
            Alert.alert('Invalid PAN', 'Please enter a valid PAN number.');
            return;
        }

        submittingRef.current = true;
        setSubmitting(true);
        try {
            await dispatch(uploadDeveloperKyc({
                profilePhoto,
                aadharFront,
                aadharBack,
                panCard,
                aadharNumber: cleanAadhar,
                panNumber: cleanPan,
            })).unwrap();
            await dispatch(submitDeveloperKyc()).unwrap();
            setProfilePhoto(null);
            setAadharFront(null);
            setAadharBack(null);
            setPanCard(null);
            await dispatch(fetchDeveloperKyc());
            router.replace('/(tabs)/home');
        } catch (error) {
            await dispatch(fetchDeveloperKyc());
            const message = typeof error === 'string' ? error : error?.message;
            Alert.alert('Submission Failed', message || 'Unable to submit KYC. Please try again.');
        } finally {
            submittingRef.current = false;
            setSubmitting(false);
        }
    };

    const rawStatus = String(kycStatus || '').toLowerCase();
    const currentStatus = rawStatus === 'pending' ? 'under_review' : rawStatus;
    const showStatusOnly = isApprovedStatus(currentStatus) || isReviewStatus(currentStatus);
    const isApproved = isApprovedStatus(currentStatus);
    const meta = isApprovedStatus(currentStatus) ? statusMeta.verified : statusMeta.under_review;
    const isRejected = currentStatus === 'rejected';
    const handleBack = () => {
        if (submittingRef.current) return;
        if (router.canGoBack()) router.back();
        else router.replace('/(tabs)/home');
    };

    if (!token) return <Redirect href="/(auth)/login" />;

    if (!kycInitialized || (kycLoading && !kyc)) {
        return (
            <View style={styles.loaderContainer}>
                <ActivityIndicator size="large" color="#4A43EC" />
                <Text style={styles.loaderText}>Loading documents...</Text>
            </View>
        );
    }

    if (showStatusOnly && !isApproved) {
        return (
            <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
                <ScrollView
                    contentContainerStyle={[styles.statusContainer, { flexGrow: 1 }]}
                    alwaysBounceVertical={true}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={onRefresh}
                            colors={["#4A43EC"]}
                            tintColor="#4A43EC"
                        />
                    }
                >
                    <StatusBar barStyle="dark-content" />
                    <View style={[styles.statusIcon, { backgroundColor: meta.bg }]}>
                        <MaterialCommunityIcons name={meta.icon} size={54} color={meta.color} />
                    </View>
                    <Text style={styles.statusTitle}>{meta.title}</Text>
                    <Text style={styles.statusMessage}>{meta.message}</Text>
                    <Pressable
                        style={[styles.primaryButton, { backgroundColor: meta.color }]}
                        onPress={() => {
                            if (isApprovedStatus(currentStatus)) {
                                router.replace('/(tabs)/home');
                            } else {
                                dispatch(fetchDeveloperKyc());
                            }
                        }}
                    >
                        {kycLoading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryButtonText}>{meta.action}</Text>}
                    </Pressable>
                </ScrollView>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.screen} edges={['top']}>
            <StatusBar barStyle="dark-content" />
            <View style={styles.header}>
                <Pressable disabled={submitting} onPress={handleBack} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={22} color="#111827" />
                </Pressable>
                <Text style={styles.headerTitle}>{isApproved ? 'KYC Documents' : 'KYC Verification'}</Text>
                <View style={styles.headerSpacer} />
            </View>

            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.flex}
            >
                <ScrollView
                    contentContainerStyle={styles.content}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    alwaysBounceVertical={true}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={onRefresh}
                            colors={["#4A43EC"]}
                            tintColor="#4A43EC"
                        />
                    }
                >
                    {isApproved && (
                        <View style={styles.approvedBanner}>
                            <MaterialCommunityIcons name="check-decagram" size={22} color="#15803D" />
                            <View style={styles.approvedBannerCopy}>
                                <Text style={styles.approvedBannerTitle}>KYC Verified</Text>
                                <Text style={styles.approvedBannerText}>These documents have been approved and are read-only.</Text>
                            </View>
                        </View>
                    )}

                    {isRejected && (
                        <View style={styles.rejectedBanner}>
                            <MaterialCommunityIcons name="alert-circle-outline" size={20} color="#DC2626" />
                            <Text style={styles.rejectedText}>
                                Your KYC was rejected{kyc?.rejection_reason ? `: ${kyc.rejection_reason}` : '. Please re-upload valid documents.'}
                            </Text>
                        </View>
                    )}

                    <Text style={styles.subtitle}>
                        {isApproved
                            ? 'Your submitted identity documents are shown below.'
                            : 'Upload these documents once. You can access the app only after admin approval.'}
                    </Text>

                    <UploadBox
                        label="Profile Photo / Selfie"
                        value={profilePhoto}
                        existingUrl={kyc?.profile_photo_url}
                        icon="camera-outline"
                        useCamera
                        onPress={() => pickSelfie(setProfilePhoto)}
                        onRemove={() => setProfilePhoto(null)}
                        onPreview={setPreviewImage}
                        disabled={submitting || isApproved}
                    />

                    <UploadBox
                        label="Aadhaar Front"
                        value={aadharFront}
                        existingUrl={kyc?.aadhar_front_url}
                        icon="cloud-upload-outline"
                        onPress={() => pickIdentityImage(setAadharFront)}
                        onRemove={() => setAadharFront(null)}
                        onPreview={setPreviewImage}
                        disabled={submitting || isApproved}
                    />

                    <UploadBox
                        label="Aadhaar Back"
                        value={aadharBack}
                        existingUrl={kyc?.aadhar_back_url}
                        icon="cloud-upload-outline"
                        onPress={() => pickIdentityImage(setAadharBack)}
                        onRemove={() => setAadharBack(null)}
                        onPreview={setPreviewImage}
                        disabled={submitting || isApproved}
                    />

                    <UploadBox
                        label="PAN Card"
                        value={panCard}
                        existingUrl={kyc?.pan_card_url}
                        icon="card-account-details-outline"
                        onPress={() => pickIdentityImage(setPanCard)}
                        onRemove={() => setPanCard(null)}
                        onPreview={setPreviewImage}
                        disabled={submitting || isApproved}
                    />

                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Aadhaar Number</Text>
                        <TextInput
                            value={aadharNumber}
                            editable={!isApproved}
                            onChangeText={(value) => setAadharNumber(value.replace(/\D/g, '').slice(0, 12))}
                            keyboardType="number-pad"
                            placeholder="Enter 12 digit Aadhaar number"
                            placeholderTextColor="#9CA3AF"
                            style={[styles.input, isApproved && styles.readOnlyInput]}
                            maxLength={12}
                        />
                    </View>

                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>PAN Number</Text>
                        <TextInput
                            value={panNumber}
                            editable={!isApproved}
                            onChangeText={(value) => setPanNumber(value.toUpperCase().slice(0, 10))}
                            autoCapitalize="characters"
                            placeholder="ABCDE1234F"
                            placeholderTextColor="#9CA3AF"
                            style={[styles.input, isApproved && styles.readOnlyInput]}
                            maxLength={10}
                        />
                    </View>

                    {!isApproved && (
                        <Pressable
                            onPress={handleSubmit}
                            disabled={submitting || kycLoading}
                            style={[styles.submitButton, (submitting || kycLoading) && styles.disabledButton]}
                        >
                            {submitting || kycLoading ? (
                                <ActivityIndicator color="#FFFFFF" />
                            ) : (
                                <Text style={styles.submitText}>{isRejected ? 'Re-submit KYC' : 'Submit KYC'}</Text>
                            )}
                        </Pressable>
                    )}
                </ScrollView>
            </KeyboardAvoidingView>
            <ImageLightbox
                visible={Boolean(previewImage)}
                images={previewImage ? [previewImage] : []}
                onClose={() => setPreviewImage(null)}
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    loaderContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
    loaderText: { marginTop: 12, color: '#6B7280', fontSize: 14 },
    flex: { flex: 1 },
    screen: { flex: 1, backgroundColor: '#FFFFFF' },
    header: {
        paddingHorizontal: 22,
        paddingVertical: 16,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottomWidth: 1,
        borderBottomColor: '#F1F5F9',
    },
    headerSpacer: { width: 28 },
    backButton: { width: 28, padding: 3 },
    headerTitle: { color: '#111827', fontSize: 18, fontWeight: '700' },
    content: { paddingHorizontal: 22, paddingTop: 18, paddingBottom: 42 },
    subtitle: {
        color: '#6B7280',
        fontSize: 14,
        lineHeight: 21,
        textAlign: 'center',
        marginBottom: 24,
    },
    rejectedBanner: {
        backgroundColor: '#FEE2E2',
        borderRadius: 14,
        padding: 14,
        marginBottom: 18,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    rejectedText: { color: '#B91C1C', fontSize: 13, lineHeight: 19, flex: 1 },
    approvedBanner: {
        backgroundColor: '#ECFDF3',
        borderColor: '#BBF7D0',
        borderWidth: 1,
        borderRadius: 14,
        padding: 14,
        marginBottom: 18,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 11,
    },
    approvedBannerCopy: { flex: 1 },
    approvedBannerTitle: { color: '#166534', fontSize: 14, fontWeight: '700' },
    approvedBannerText: { color: '#15803D', fontSize: 12, lineHeight: 18, marginTop: 2 },
    fieldBlock: { marginBottom: 22 },
    label: { color: '#374151', fontSize: 14, fontWeight: '700', marginBottom: 9 },
    uploadBox: {
        height: 158,
        borderRadius: 16,
        borderWidth: 1.5,
        borderStyle: 'dashed',
        borderColor: '#B9C5FF',
        backgroundColor: '#F7F8FF',
        alignItems: 'center',
        justifyContent: 'center',
    },
    uploadIcon: {
        width: 54,
        height: 54,
        borderRadius: 27,
        backgroundColor: '#FFFFFF',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 10,
    },
    uploadTitle: { color: '#111827', fontSize: 14, fontWeight: '700' },
    uploadHint: { color: '#9CA3AF', fontSize: 11, marginTop: 4 },
    uploadedCard: {
        borderRadius: 16,
        borderWidth: 1,
        borderColor: '#E5E7EB',
        padding: 12,
        backgroundColor: '#FFFFFF',
    },
    fileRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
    fileIcon: {
        width: 38,
        height: 38,
        borderRadius: 10,
        backgroundColor: '#F4F7FF',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 10,
    },
    fileName: { flex: 1, color: '#111827', fontSize: 13, fontWeight: '700' },
    removeButton: { backgroundColor: '#FEF2F2', borderRadius: 20, padding: 8 },
    replaceButton: { backgroundColor: '#EEF2FF', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 7 },
    replaceText: { color: '#4A43EC', fontSize: 12, fontWeight: '700' },
    verifiedBadge: { backgroundColor: '#DCFCE7', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 5 },
    verifiedBadgeText: { color: '#15803D', fontSize: 11, fontWeight: '700' },
    previewButton: {
        width: '100%',
        height: 210,
        borderRadius: 12,
        overflow: 'hidden',
        backgroundColor: '#F8FAFC',
        alignItems: 'center',
        justifyContent: 'center',
    },
    preview: { width: '100%', height: '100%' },
    previewHint: {
        position: 'absolute',
        right: 8,
        bottom: 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 5,
        borderRadius: 12,
        backgroundColor: 'rgba(17, 24, 39, 0.72)',
    },
    previewHintText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
    inputGroup: { marginBottom: 20 },
    input: {
        borderWidth: 1,
        borderColor: '#E5E7EB',
        borderRadius: 14,
        paddingHorizontal: 14,
        paddingVertical: Platform.OS === 'ios' ? 14 : 11,
        color: '#111827',
        fontSize: 15,
        backgroundColor: '#FFFFFF',
    },
    readOnlyInput: { backgroundColor: '#F8FAFC', color: '#475569' },
    submitButton: {
        backgroundColor: '#4A43EC',
        borderRadius: 14,
        paddingVertical: 16,
        alignItems: 'center',
        marginTop: 4,
    },
    disabledButton: { opacity: 0.7 },
    submitText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
    statusContainer: {
        flex: 1,
        backgroundColor: '#FFFFFF',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 30,
    },
    statusIcon: {
        width: 96,
        height: 96,
        borderRadius: 48,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 24,
    },
    statusTitle: { color: '#111827', fontSize: 22, fontWeight: '700', marginBottom: 10, textAlign: 'center' },
    statusMessage: { color: '#6B7280', fontSize: 14, lineHeight: 22, textAlign: 'center' },
    primaryButton: {
        minWidth: 190,
        borderRadius: 14,
        alignItems: 'center',
        paddingVertical: 15,
        paddingHorizontal: 22,
        marginTop: 30,
    },
    primaryButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
