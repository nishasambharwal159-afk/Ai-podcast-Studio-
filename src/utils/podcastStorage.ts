import type {
  AppSettings,
  GeneratedImageRecord,
  LearningMetrics,
  LearningPathRecord,
  PodcastEpisode,
  StudioNotification,
  StudyArtifact,
  ToolPreferences,
  TutorSession,
  UploadedPdfRecord,
  UserProfile,
} from '../types/podcast.ts';

const DB_NAME = 'ai_podcast_studio_db';
const DB_VERSION = 4;
const STORE_NAME = 'episodes';
const PDF_STORE_NAME = 'pdfs';
const STUDY_STORE_NAME = 'studyArtifacts';
const PATH_STORE_NAME = 'learningPaths';
const TUTOR_STORE_NAME = 'tutorSessions';
const IMAGE_STORE_NAME = 'generatedImages';

const THEME_KEY = 'ai_podcast_studio_theme';
const RESUME_PREFIX = 'ai_podcast_resume_';
const PROFILE_KEY = 'ai_podcast_studio_profile_v1';
const SETTINGS_KEY = 'ai_podcast_studio_settings_v1';
const NOTIFICATIONS_KEY = 'ai_podcast_studio_notifications_v1';
const METRICS_KEY = 'ai_podcast_studio_metrics_v1';
const TOOL_PREFS_KEY = 'ai_podcast_studio_tool_prefs_v1';

export const DEFAULT_USER_PROFILE: UserProfile = {
  name: 'Nisha Sambharwal',
  email: 'nishasambharwal159@gmail.com',
  bio: 'Lifelong learner turning textbooks, PDFs, and tough exam questions into audio, animated lessons, notes, and guided study paths.',
  avatarUrl: '/src/assets/images/learner_profile_avatar_1797462440398.jpg',
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'dark',
  uiLanguage: 'english',
  notificationsEnabled: true,
  learningRemindersEnabled: true,
  defaultPodcastLanguage: 'english',
  defaultVoice: 'male',
  defaultPlaybackSpeed: 1,
  defaultVideoQuality: '720p',
  defaultVideoStyle: '2d-animation',
};

export const DEFAULT_NOTIFICATIONS: StudioNotification[] = [
  {
    id: 'notif-welcome-v3',
    type: 'update',
    title: 'Next-Gen AI Learning Studio Ready',
    message:
      'Explore AI Podcasts, Animated Videos, AI Study Tutor, Mind Maps, Flashcards, Quizzes, and Guided Learning Paths.',
    createdAt: '2026-12-16T08:00:00.000Z',
    read: false,
  },
];

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(PDF_STORE_NAME)) {
        const pdfStore = db.createObjectStore(PDF_STORE_NAME, { keyPath: 'id' });
        pdfStore.createIndex('uploadedAt', 'uploadedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STUDY_STORE_NAME)) {
        const studyStore = db.createObjectStore(STUDY_STORE_NAME, { keyPath: 'id' });
        studyStore.createIndex('createdAt', 'createdAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(PATH_STORE_NAME)) {
        const pathStore = db.createObjectStore(PATH_STORE_NAME, { keyPath: 'id' });
        pathStore.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(TUTOR_STORE_NAME)) {
        const tutorStore = db.createObjectStore(TUTOR_STORE_NAME, { keyPath: 'id' });
        tutorStore.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(IMAGE_STORE_NAME)) {
        const imageStore = db.createObjectStore(IMAGE_STORE_NAME, { keyPath: 'id' });
        imageStore.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open podcast library database.'));
  });
}

export async function saveEpisodeToLibrary(episode: PodcastEpisode): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(episode);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save episode.'));
  });
}

export async function loadAllEpisodes(): Promise<PodcastEpisode[]> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const items = (req.result as PodcastEpisode[]) || [];
        items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function deleteEpisodeFromLibrary(id: string): Promise<void> {
  const db = await openDatabase();
  try {
    localStorage.removeItem(`${RESUME_PREFIX}${id}`);
  } catch {
    // ignore storage errors
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to delete episode.'));
  });
}

export async function saveUploadedPdf(pdf: UploadedPdfRecord): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PDF_STORE_NAME, 'readwrite');
    tx.objectStore(PDF_STORE_NAME).put(pdf);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save uploaded PDF.'));
  });
}

export async function loadAllUploadedPdfs(): Promise<UploadedPdfRecord[]> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(PDF_STORE_NAME, 'readonly');
      const req = tx.objectStore(PDF_STORE_NAME).getAll();
      req.onsuccess = () => {
        const items = (req.result as UploadedPdfRecord[]) || [];
        items.sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function deleteUploadedPdf(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PDF_STORE_NAME, 'readwrite');
    tx.objectStore(PDF_STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to delete PDF record.'));
  });
}

export async function saveStudyArtifact(artifact: StudyArtifact): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STUDY_STORE_NAME, 'readwrite');
    tx.objectStore(STUDY_STORE_NAME).put(artifact);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save study material.'));
  });
}

export async function loadAllStudyArtifacts(): Promise<StudyArtifact[]> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STUDY_STORE_NAME, 'readonly');
      const req = tx.objectStore(STUDY_STORE_NAME).getAll();
      req.onsuccess = () => {
        const items = (req.result as StudyArtifact[]) || [];
        items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function deleteStudyArtifact(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STUDY_STORE_NAME, 'readwrite');
    tx.objectStore(STUDY_STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to delete study material.'));
  });
}

export async function saveLearningPath(pathRecord: LearningPathRecord): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PATH_STORE_NAME, 'readwrite');
    tx.objectStore(PATH_STORE_NAME).put(pathRecord);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save learning path.'));
  });
}

export async function loadAllLearningPaths(): Promise<LearningPathRecord[]> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(PATH_STORE_NAME, 'readonly');
      const req = tx.objectStore(PATH_STORE_NAME).getAll();
      req.onsuccess = () => {
        const items = (req.result as LearningPathRecord[]) || [];
        items.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function deleteLearningPath(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PATH_STORE_NAME, 'readwrite');
    tx.objectStore(PATH_STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to delete learning path.'));
  });
}

export async function saveTutorSession(session: TutorSession): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(TUTOR_STORE_NAME, 'readwrite');
    tx.objectStore(TUTOR_STORE_NAME).put(session);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save tutor conversation.'));
  });
}

export async function loadAllTutorSessions(): Promise<TutorSession[]> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(TUTOR_STORE_NAME, 'readonly');
      const req = tx.objectStore(TUTOR_STORE_NAME).getAll();
      req.onsuccess = () => {
        const items = (req.result as TutorSession[]) || [];
        items.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function deleteTutorSession(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(TUTOR_STORE_NAME, 'readwrite');
    tx.objectStore(TUTOR_STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to delete tutor conversation.'));
  });
}

export function savePlaybackPosition(episodeId: string, seconds: number): void {
  try {
    localStorage.setItem(`${RESUME_PREFIX}${episodeId}`, String(Math.floor(seconds * 10) / 10));
  } catch {
    // ignore quota errors
  }
}

export function getPlaybackPosition(episodeId: string): number {
  try {
    const raw = localStorage.getItem(`${RESUME_PREFIX}${episodeId}`);
    if (!raw) return 0;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function getSavedTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  return 'dark';
}

export function saveTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function loadUserProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return { ...DEFAULT_USER_PROFILE };
    return { ...DEFAULT_USER_PROFILE, ...(JSON.parse(raw) as Partial<UserProfile>) };
  } catch {
    return { ...DEFAULT_USER_PROFILE };
  }
}

export function saveUserProfile(profile: UserProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export function loadAppSettings(): AppSettings {
  try {
    const savedTheme = getSavedTheme();
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_APP_SETTINGS, theme: savedTheme };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_APP_SETTINGS,
      ...parsed,
      theme: parsed.theme === 'light' || parsed.theme === 'dark' ? parsed.theme : savedTheme,
    };
  } catch {
    return { ...DEFAULT_APP_SETTINGS, theme: getSavedTheme() };
  }
}

export function saveAppSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    saveTheme(settings.theme);
  } catch {
    // ignore
  }
}

export function loadNotifications(): StudioNotification[] {
  try {
    const raw = localStorage.getItem(NOTIFICATIONS_KEY);
    if (!raw) return [...DEFAULT_NOTIFICATIONS];
    const parsed = JSON.parse(raw) as StudioNotification[];
    return Array.isArray(parsed) ? parsed : [...DEFAULT_NOTIFICATIONS];
  } catch {
    return [...DEFAULT_NOTIFICATIONS];
  }
}

export function saveNotifications(notifications: StudioNotification[]): void {
  try {
    localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(notifications.slice(0, 40)));
  } catch {
    // ignore
  }
}

export function loadLearningMetrics(): LearningMetrics {
  try {
    const raw = localStorage.getItem(METRICS_KEY);
    if (!raw) return { listeningTimeSec: 0, learningTimeSec: 0 };
    const parsed = JSON.parse(raw) as Partial<LearningMetrics>;
    return {
      listeningTimeSec: Number(parsed.listeningTimeSec) || 0,
      learningTimeSec: Number(parsed.learningTimeSec) || 0,
    };
  } catch {
    return { listeningTimeSec: 0, learningTimeSec: 0 };
  }
}

export function saveLearningMetrics(metrics: LearningMetrics): void {
  try {
    localStorage.setItem(METRICS_KEY, JSON.stringify(metrics));
  } catch {
    // ignore
  }
}

export function clearStudioCache(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(RESUME_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
}

export async function saveGeneratedImage(record: GeneratedImageRecord): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IMAGE_STORE_NAME, 'readwrite');
    tx.objectStore(IMAGE_STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save generated image.'));
  });
}

export async function loadAllGeneratedImages(): Promise<GeneratedImageRecord[]> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IMAGE_STORE_NAME, 'readonly');
      const req = tx.objectStore(IMAGE_STORE_NAME).getAll();
      req.onsuccess = () => {
        const items = (req.result as GeneratedImageRecord[]) || [];
        items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function deleteGeneratedImage(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IMAGE_STORE_NAME, 'readwrite');
    tx.objectStore(IMAGE_STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to delete generated image.'));
  });
}

export function loadToolPreferences(): ToolPreferences {
  try {
    const raw = localStorage.getItem(TOOL_PREFS_KEY);
    if (!raw) {
      return {
        favoriteToolIds: ['ai-image-generator', 'pdf-to-podcast', 'pdf-to-animated-video', 'mcq-generator'],
        recentToolIds: [],
        history: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<ToolPreferences>;
    return {
      favoriteToolIds: Array.isArray(parsed.favoriteToolIds) ? parsed.favoriteToolIds : [],
      recentToolIds: Array.isArray(parsed.recentToolIds) ? parsed.recentToolIds : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return {
      favoriteToolIds: ['ai-image-generator', 'pdf-to-podcast', 'pdf-to-animated-video', 'mcq-generator'],
      recentToolIds: [],
      history: [],
    };
  }
}

export function saveToolPreferences(prefs: ToolPreferences): void {
  try {
    localStorage.setItem(
      TOOL_PREFS_KEY,
      JSON.stringify({
        favoriteToolIds: prefs.favoriteToolIds.slice(0, 40),
        recentToolIds: prefs.recentToolIds.slice(0, 12),
        history: prefs.history.slice(0, 40),
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

export function base64ToMp3Blob(base64: string, mimeType = 'audio/mpeg'): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}
