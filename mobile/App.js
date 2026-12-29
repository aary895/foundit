import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE, API_ORIGIN } from './src/config';

const COLORS = {
  navy: '#0F2537',
  teal: '#0D9488',
  coral: '#EA580C',
  bg: '#F6F8FA',
  card: '#FFFFFF',
  muted: '#64748B',
  border: '#E2E8F0',
};

const CATEGORIES = [
  'Bags & Backpacks',
  'Mobile Phones',
  'Wallets & Purses',
  'ID Cards & Documents',
  'Keys',
  'Electronics',
  'Watches & Jewellery',
  'Other',
];

export default function App() {
  const [tab, setTab] = useState('home'); // home | browse | report | matches | profile
  const [token, setToken] = useState('');
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState(null);
  const [items, setItems] = useState([]);
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(false);

  // Auth form
  const [email, setEmail] = useState('riya@foundit.app');
  const [password, setPassword] = useState('Foundit@123');

  // Report form
  const [repType, setRepType] = useState('lost');
  const [repTitle, setRepTitle] = useState('');
  const [repDesc, setRepDesc] = useState('');
  const [repCategory, setRepCategory] = useState(CATEGORIES[0]);
  const [repColor, setRepColor] = useState('Black');
  const [repLocName, setRepLocName] = useState('');
  const [repCoords, setRepCoords] = useState(null);
  const [repPhoto, setRepPhoto] = useState(null);

  const apiCall = useCallback(
    async (endpoint, options = {}) => {
      const headers = { ...(options.headers || {}) };
      if (!(options.body instanceof FormData) && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
      }
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Request failed');
      return data;
    },
    [token]
  );

  const loadPublic = useCallback(async () => {
    setLoading(true);
    try {
      const [st, list] = await Promise.all([
        apiCall('/items/stats/summary'),
        apiCall('/items?status=active&sort=newest'),
      ]);
      setStats(st);
      setItems(list.items || []);
    } catch (e) {
      // Backend might need IP update in src/config.js when using a physical phone
    } finally {
      setLoading(false);
    }
  }, [apiCall]);

  const loadMatches = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiCall('/matches/mine');
      setMatches(data.matches || []);
    } catch {
      setMatches([]);
    }
  }, [apiCall, token]);

  useEffect(() => {
    AsyncStorage.getItem('foundit_token').then((saved) => {
      if (saved) setToken(saved);
    });
    loadPublic();
  }, [loadPublic]);

  useEffect(() => {
    if (token) {
      apiCall('/auth/me')
        .then((d) => setUser(d.user))
        .catch(() => setToken(''));
      loadMatches();
    }
  }, [token, apiCall, loadMatches]);

  const handleLogin = async () => {
    try {
      const res = await apiCall('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      await AsyncStorage.setItem('foundit_token', res.token);
      setToken(res.token);
      setUser(res.user);
      Alert.alert('Signed in', `Welcome back, ${res.user.name}!`);
      setTab('home');
    } catch (e) {
      Alert.alert('Sign in failed', e.message);
    }
  };

  const handleLogout = async () => {
    await AsyncStorage.removeItem('foundit_token');
    setToken('');
    setUser(null);
    setMatches([]);
  };

  const pickPhoto = async (useCamera) => {
    const perm = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert('Permission needed', 'Allow access to attach a photo.');
    const res = useCamera
      ? await ImagePicker.launchCameraAsync({ quality: 0.75 })
      : await ImagePicker.launchImageLibraryAsync({ quality: 0.75 });
    if (!res.canceled && res.assets?.[0]) setRepPhoto(res.assets[0]);
  };

  const captureGps = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return Alert.alert('Location denied', 'Enter the place manually instead.');
    const loc = await Location.getCurrentPositionAsync({});
    setRepCoords({ lat: loc.coords.latitude, lng: loc.coords.longitude });
    if (!repLocName) setRepLocName('Current GPS Location');
  };

  const submitReport = async () => {
    if (!token) return setTab('profile');
    if (!repTitle.trim() || !repDesc.trim() || !repLocName.trim()) {
      return Alert.alert('Missing fields', 'Title, description, and location are required.');
    }
    try {
      const fd = new FormData();
      fd.append('type', repType);
      fd.append('title', repTitle.trim());
      fd.append('category', repCategory);
      fd.append('color', repColor);
      fd.append('description', repDesc.trim());
      fd.append('locationName', repLocName.trim());
      fd.append('dateOccurred', new Date().toISOString().slice(0, 10));
      if (repCoords) {
        fd.append('lat', String(repCoords.lat));
        fd.append('lng', String(repCoords.lng));
      }
      if (repPhoto) {
        fd.append('image', {
          uri: repPhoto.uri,
          name: 'foundit-upload.jpg',
          type: 'image/jpeg',
        });
      }
      const res = await apiCall('/items', { method: 'POST', body: fd });
      Alert.alert('Report submitted!', `AI found ${res.matchesFound} potential match(es).`);
      setRepTitle('');
      setRepDesc('');
      setRepLocName('');
      setRepPhoto(null);
      loadPublic();
      loadMatches();
      setTab('matches');
    } catch (e) {
      Alert.alert('Error', e.message);
    }
  };

  const renderItemCard = (item) => (
    <View key={item.id} style={styles.card}>
      {item.imageUrl ? (
        <Image
          source={{ uri: item.imageUrl.startsWith('http') ? item.imageUrl : `${API_ORIGIN}${item.imageUrl}` }}
          style={styles.cardImg}
        />
      ) : null}
      <View style={styles.cardBody}>
        <View style={styles.rowBetween}>
          <Text style={[styles.badge, { backgroundColor: item.type === 'lost' ? COLORS.coral : COLORS.teal }]}>
            {item.type.toUpperCase()}
          </Text>
          {item.topMatchScore >= 48 ? (
            <Text style={styles.matchPill}>✨ {item.topMatchScore}% match</Text>
          ) : null}
        </View>
        <Text style={styles.cardTitle}>{item.title}</Text>
        <Text style={styles.cardDesc} numberOfLines={2}>{item.description}</Text>
        <Text style={styles.cardMeta}>📍 {item.location?.name} · {item.dateOccurred}</Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <Text style={styles.logo}>FOUNDIT<Text style={{ color: '#2DD4BF' }}>!</Text></Text>
        <Text style={styles.tagline}>AI Lost & Found</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {tab === 'home' && (
          <View>
            <View style={styles.hero}>
              <Text style={styles.heroTitle}>Losing something shouldn&apos;t mean losing it forever.</Text>
              <View style={styles.heroActions}>
                <TouchableOpacity style={[styles.btn, { backgroundColor: COLORS.coral }]} onPress={() => { setRepType('lost'); setTab('report'); }}>
                  <Text style={styles.btnText}>I Lost Item</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.btn, { backgroundColor: COLORS.teal }]} onPress={() => { setRepType('found'); setTab('report'); }}>
                  <Text style={styles.btnText}>I Found Item</Text>
                </TouchableOpacity>
              </View>
              {stats && (
                <View style={styles.statGrid}>
                  <View style={styles.statBox}><Text style={styles.statNum}>{stats.activeReports}</Text><Text style={styles.statLbl}>Active</Text></View>
                  <View style={styles.statBox}><Text style={styles.statNum}>{stats.potentialMatches}</Text><Text style={styles.statLbl}>AI Matches</Text></View>
                  <View style={styles.statBox}><Text style={styles.statNum}>{stats.returnedItems}</Text><Text style={styles.statLbl}>Returned</Text></View>
                </View>
              )}
            </View>
            <Text style={styles.sectionTitle}>Recent Reports</Text>
            {loading ? <ActivityIndicator color={COLORS.teal} /> : items.slice(0, 6).map(renderItemCard)}
          </View>
        )}

        {tab === 'browse' && (
          <View>
            <Text style={styles.sectionTitle}>All Active Listings ({items.length})</Text>
            {items.map(renderItemCard)}
          </View>
        )}

        {tab === 'report' && (
          <View style={styles.formCard}>
            <Text style={styles.sectionTitle}>Submit {repType.toUpperCase()} Report</Text>
            <View style={styles.rowGap}>
              <TouchableOpacity style={[styles.switchBtn, repType === 'lost' && { backgroundColor: COLORS.coral }]} onPress={() => setRepType('lost')}>
                <Text style={[styles.switchText, repType === 'lost' && { color: '#fff' }]}>Lost</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.switchBtn, repType === 'found' && { backgroundColor: COLORS.teal }]} onPress={() => setRepType('found')}>
                <Text style={[styles.switchText, repType === 'found' && { color: '#fff' }]}>Found</Text>
              </TouchableOpacity>
            </View>
            <TextInput style={styles.input} placeholder="Item title" value={repTitle} onChangeText={setRepTitle} />
            <TextInput style={styles.input} placeholder="Colour (e.g., Black)" value={repColor} onChangeText={setRepColor} />
            <TextInput style={[styles.input, { height: 84 }]} multiline placeholder="Description..." value={repDesc} onChangeText={setRepDesc} />
            <TextInput style={styles.input} placeholder="Place / Landmark name" value={repLocName} onChangeText={setRepLocName} />
            <View style={styles.rowGap}>
              <TouchableOpacity style={styles.outlineBtn} onPress={() => pickPhoto(true)}><Text style={styles.outlineText}>📷 Camera</Text></TouchableOpacity>
              <TouchableOpacity style={styles.outlineBtn} onPress={() => pickPhoto(false)}><Text style={styles.outlineText}>🖼 Gallery</Text></TouchableOpacity>
              <TouchableOpacity style={styles.outlineBtn} onPress={captureGps}><Text style={styles.outlineText}>📍 GPS</Text></TouchableOpacity>
            </View>
            {repPhoto && <Image source={{ uri: repPhoto.uri }} style={styles.preview} />}
            <TouchableOpacity style={[styles.btn, { backgroundColor: COLORS.teal, marginTop: 12 }]} onPress={submitReport}>
              <Text style={styles.btnText}>Submit & Run AI Matching</Text>
            </TouchableOpacity>
          </View>
        )}

        {tab === 'matches' && (
          <View>
            <Text style={styles.sectionTitle}>AI Potential Matches</Text>
            {!user ? (
              <TouchableOpacity style={[styles.btn, { backgroundColor: COLORS.teal }]} onPress={() => setTab('profile')}>
                <Text style={styles.btnText}>Sign in to view matches</Text>
              </TouchableOpacity>
            ) : matches.length === 0 ? (
              <Text style={styles.cardMeta}>No matches yet. Submit a report to scan automatically.</Text>
            ) : (
              matches.map((m) => (
                <View key={m.id} style={styles.card}>
                  <View style={styles.cardBody}>
                    <Text style={styles.matchPill}>✨ {m.score}% {m.confidence} Match · {m.engine}</Text>
                    <Text style={styles.cardTitle}>{m.lostItem.title}</Text>
                    <Text style={styles.cardDesc}>↔ {m.foundItem.title}</Text>
                    <Text style={styles.cardMeta}>Visual: {m.breakdown?.visual ?? '—'}% · Text: {m.breakdown?.text}% · Location: {m.breakdown?.location}%</Text>
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {tab === 'profile' && (
          <View style={styles.formCard}>
            {user ? (
              <>
                <Text style={styles.sectionTitle}>{user.name}</Text>
                <Text style={styles.cardMeta}>{user.email} · {user.role}</Text>
                <Text style={[styles.cardDesc, { marginVertical: 12 }]}>
                  Privacy active: your email and phone stay hidden by default until you share them in chat.
                </Text>
                <TouchableOpacity style={[styles.btn, { backgroundColor: COLORS.coral }]} onPress={handleLogout}>
                  <Text style={styles.btnText}>Sign Out</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Text style={styles.sectionTitle}>Sign In</Text>
                <TextInput style={styles.input} placeholder="Email" autoCapitalize="none" value={email} onChangeText={setEmail} />
                <TextInput style={styles.input} placeholder="Password" secureTextEntry value={password} onChangeText={setPassword} />
                <TouchableOpacity style={[styles.btn, { backgroundColor: COLORS.teal }]} onPress={handleLogin}>
                  <Text style={styles.btnText}>Sign In</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        )}
      </ScrollView>

      {/* Native Bottom Tab Bar */}
      <View style={styles.tabBar}>
        {[
          ['home', 'Home'],
          ['browse', 'Browse'],
          ['report', 'Report'],
          ['matches', 'Matches'],
          ['profile', user ? 'Profile' : 'Sign In'],
        ].map(([key, label]) => (
          <TouchableOpacity key={key} style={styles.tabItem} onPress={() => setTab(key)}>
            <Text style={[styles.tabLabel, tab === key && { color: COLORS.teal, fontWeight: '700' }]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: { backgroundColor: COLORS.navy, paddingHorizontal: 18, paddingVertical: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logo: { color: '#fff', fontSize: 22, fontWeight: '800' },
  tagline: { color: '#94A3B8', fontSize: 12, fontWeight: '600' },
  scroll: { padding: 16, paddingBottom: 32 },
  hero: { backgroundColor: COLORS.navy, borderRadius: 20, padding: 18, marginBottom: 18 },
  heroTitle: { color: '#fff', fontSize: 20, fontWeight: '800', lineHeight: 26 },
  heroActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  statGrid: { flexDirection: 'row', gap: 8, marginTop: 14 },
  statBox: { flex: 1, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 12, padding: 10, alignItems: 'center' },
  statNum: { color: '#2DD4BF', fontSize: 20, fontWeight: '800' },
  statLbl: { color: '#CBD5E1', fontSize: 11 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: COLORS.navy, marginBottom: 10 },
  card: { backgroundColor: COLORS.card, borderRadius: 16, marginBottom: 12, overflow: 'hidden', borderWidth: 1, borderColor: COLORS.border },
  cardImg: { width: '100%', height: 150, backgroundColor: '#E2E8F0' },
  cardBody: { padding: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  badge: { color: '#fff', fontSize: 10, fontWeight: '800', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99 },
  matchPill: { fontSize: 11, fontWeight: '700', color: COLORS.teal },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.navy },
  cardDesc: { fontSize: 12, color: COLORS.muted, marginTop: 3 },
  cardMeta: { fontSize: 11, color: '#94A3B8', marginTop: 6 },
  formCard: { backgroundColor: '#fff', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: COLORS.border },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, marginBottom: 10, backgroundColor: '#F8FAFC' },
  rowGap: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  switchBtn: { flex: 1, paddingVertical: 10, borderRadius: 12, backgroundColor: '#F1F5F9', alignItems: 'center' },
  switchText: { fontWeight: '700', color: COLORS.navy },
  outlineBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center' },
  outlineText: { fontSize: 12, fontWeight: '600', color: COLORS.navy },
  preview: { width: '100%', height: 180, borderRadius: 12, marginTop: 4 },
  btn: { flex: 1, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  tabBar: { flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderColor: COLORS.border, paddingVertical: 10 },
  tabItem: { flex: 1, alignItems: 'center' },
  tabLabel: { fontSize: 12, fontWeight: '600', color: COLORS.muted },
});
