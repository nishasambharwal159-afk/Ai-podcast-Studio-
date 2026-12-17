import test from 'node:test';
import assert from 'node:assert/strict';
import type { PodcastEpisode, StudyArtifact, TutorSession, UploadedPdfRecord } from '../types/podcast.ts';
import {
  computeLibraryStats,
  deriveEpisodeChapters,
  filterLibraryEpisodes,
  filterStudyArtifacts,
  formatBytesCompact,
  getEpisodeContinueProgressPct,
  getTimeGreeting,
  searchStudioContent,
} from './studioHelpers.ts';

function makeEpisode(overrides: Partial<PodcastEpisode> = {}): PodcastEpisode {
  return {
    id: 'ep-1',
    title: 'Sample Episode',
    summary: 'Exploring scientific concepts cleanly.',
    createdAt: '2026-12-16T10:00:00.000Z',
    sourceName: 'Notes.pdf',
    sourceWordCount: 400,
    language: 'english',
    style: 'educational',
    durationMinutes: 5,
    actualDurationSec: 120,
    hosts: 2,
    voiceType: 'male',
    speed: 'normal',
    transcript: [
      {
        id: 'seg-1',
        speaker: 'Host 1',
        hostName: 'Rajesh',
        role: 'male',
        text: 'Let us examine Newton laws of motion.',
        startTimeSec: 0,
        endTimeSec: 60,
      },
    ],
    audioMimeType: 'audio/mpeg',
    mediaType: 'podcast',
    ...overrides,
  };
}

function makeArtifact(overrides: Partial<StudyArtifact> = {}): StudyArtifact {
  return {
    id: 'art-1',
    format: 'notes',
    title: 'Thermodynamics Study Notes',
    sourceName: 'Physics Chapter 5',
    sourceSnippet: 'First and second laws of thermodynamics',
    language: 'english',
    createdAt: '2026-12-16T09:00:00.000Z',
    data: {
      overview: 'Laws of energy transfer',
      sections: [{ heading: 'First Law', bullets: ['Energy is conserved'] }],
      keyTerms: [{ term: 'Entropy', definition: 'Measure of disorder' }],
    },
    ...overrides,
  };
}

test('getTimeGreeting adapts to morning, afternoon, evening with first name', () => {
  assert.equal(getTimeGreeting(8, 'Nisha Sambharwal'), 'Good morning, Nisha');
  assert.equal(getTimeGreeting(14, 'Nisha Sambharwal'), 'Good afternoon, Nisha');
  assert.equal(getTimeGreeting(21, 'Nisha Sambharwal'), 'Good evening, Nisha');
  assert.equal(getTimeGreeting(9, ''), 'Good morning');
});

test('filterLibraryEpisodes filters tabs, favorites, downloads, language, sort, and search', () => {
  const episodes: PodcastEpisode[] = [
    makeEpisode({
      id: 'p1',
      title: 'Zebra Quantum Intro',
      mediaType: 'podcast',
      isFavorite: true,
      createdAt: '2026-12-15T10:00:00.000Z',
    }),
    makeEpisode({
      id: 'v1',
      title: 'Alpha Rocket Video Lesson',
      mediaType: 'video',
      language: 'hindi',
      isDownloaded: true,
      createdAt: '2026-12-16T10:00:00.000Z',
    }),
  ];

  assert.equal(
    filterLibraryEpisodes(episodes, { tab: 'all', searchQuery: '', language: 'all' }).length,
    2
  );
  assert.deepEqual(
    filterLibraryEpisodes(episodes, { tab: 'podcasts', searchQuery: '', language: 'all' }).map((e) => e.id),
    ['p1']
  );
  assert.deepEqual(
    filterLibraryEpisodes(episodes, { tab: 'videos', searchQuery: '', language: 'all' }).map((e) => e.id),
    ['v1']
  );
  assert.deepEqual(
    filterLibraryEpisodes(episodes, { tab: 'favorites', searchQuery: '', language: 'all' }).map((e) => e.id),
    ['p1']
  );
  assert.deepEqual(
    filterLibraryEpisodes(episodes, { tab: 'downloads', searchQuery: '', language: 'all' }).map((e) => e.id),
    ['v1']
  );
  assert.deepEqual(
    filterLibraryEpisodes(episodes, { tab: 'all', searchQuery: '', language: 'all', sort: 'title' }).map(
      (e) => e.id
    ),
    ['v1', 'p1']
  );
  assert.deepEqual(
    filterLibraryEpisodes(episodes, { tab: 'all', searchQuery: 'rocket', language: 'hindi' }).map((e) => e.id),
    ['v1']
  );
});

test('filterStudyArtifacts filters notes, mindmaps, flashcards, quizzes, and favorites', () => {
  const artifacts: StudyArtifact[] = [
    makeArtifact({ id: 'n1', format: 'notes', title: 'Cell Biology Notes', isFavorite: true }),
    makeArtifact({
      id: 'm1',
      format: 'mindmap',
      title: 'Photosynthesis Mind Map',
      data: { centralTopic: 'Photosynthesis', overview: '', branches: [] },
    }),
    makeArtifact({
      id: 'f1',
      format: 'flashcards',
      title: 'Rocket Flashcards',
      data: { cards: [] },
    }),
    makeArtifact({
      id: 'q1',
      format: 'quiz',
      title: 'Optics Quiz',
      data: { questions: [] },
    }),
  ];

  assert.deepEqual(
    filterStudyArtifacts(artifacts, { tab: 'notes', searchQuery: '', language: 'all' }).map((a) => a.id),
    ['n1']
  );
  assert.deepEqual(
    filterStudyArtifacts(artifacts, { tab: 'mindmaps', searchQuery: '', language: 'all' }).map((a) => a.id),
    ['m1']
  );
  assert.deepEqual(
    filterStudyArtifacts(artifacts, { tab: 'flashcards', searchQuery: '', language: 'all' }).map((a) => a.id),
    ['f1']
  );
  assert.deepEqual(
    filterStudyArtifacts(artifacts, { tab: 'quizzes', searchQuery: '', language: 'all' }).map((a) => a.id),
    ['q1']
  );
  assert.deepEqual(
    filterStudyArtifacts(artifacts, { tab: 'favorites', searchQuery: '', language: 'all' }).map((a) => a.id),
    ['n1']
  );
});

test('deriveEpisodeChapters derives chapters cleanly from scenes or transcript', () => {
  const ep = makeEpisode({
    transcript: [
      { id: '1', speaker: 'Host 1', hostName: 'Rajesh', role: 'male', text: 'Intro', startTimeSec: 0, endTimeSec: 15 },
      { id: '2', speaker: 'Host 2', hostName: 'Ananya', role: 'female', text: 'Concept', startTimeSec: 15, endTimeSec: 30 },
      { id: '3', speaker: 'Host 1', hostName: 'Rajesh', role: 'male', text: 'Example', startTimeSec: 30, endTimeSec: 45 },
      { id: '4', speaker: 'Host 2', hostName: 'Ananya', role: 'female', text: 'Deep dive', startTimeSec: 45, endTimeSec: 60 },
      { id: '5', speaker: 'Host 1', hostName: 'Rajesh', role: 'male', text: 'Wrap up', startTimeSec: 60, endTimeSec: 75 },
    ],
  });
  const chapters = deriveEpisodeChapters(ep);
  assert.equal(chapters.length, 4);
  assert.equal(chapters[0].startTimeSec, 0);
});

test('searchStudioContent returns grouped matches across podcasts, videos, study items, tutor, pdfs, and topics', () => {
  const episodes: PodcastEpisode[] = [
    makeEpisode({ id: 'p1', title: 'Photosynthesis Audio', mediaType: 'podcast' }),
    makeEpisode({ id: 'v1', title: 'Rocket Science Video', mediaType: 'video' }),
  ];
  const pdfs: UploadedPdfRecord[] = [
    {
      id: 'pdf-1',
      fileName: 'Physics_Rocket_Worksheet.pdf',
      pageCount: 2,
      wordCount: 310,
      charCount: 1900,
      text: 'Calculate rocket acceleration in deep space.',
      extractionMethod: 'pdf-text',
      uploadedAt: '2026-12-16T10:00:00.000Z',
    },
  ];
  const studyArtifacts: StudyArtifact[] = [
    makeArtifact({ id: 's1', format: 'mindmap', title: 'Rocket Thrust Map' }),
    makeArtifact({ id: 's2', format: 'flashcards', title: 'Rocket Flashcards', data: { cards: [] } }),
  ];
  const tutorSessions: TutorSession[] = [
    {
      id: 't1',
      title: 'Rocket Physics Doubt',
      language: 'english',
      simpleMode: true,
      mode: 'step-by-step',
      messages: [
        {
          id: 'm1',
          role: 'user',
          text: 'How do rockets accelerate in vacuum?',
          mode: 'step-by-step',
          timestamp: '2026-12-16T10:00:00.000Z',
        },
      ],
      createdAt: '2026-12-16T10:00:00.000Z',
      updatedAt: '2026-12-16T10:00:00.000Z',
    },
  ];

  const rocketResults = searchStudioContent({
    query: 'rocket',
    episodes,
    pdfs,
    studyArtifacts,
    tutorSessions,
  });
  assert.equal(rocketResults.podcasts.length, 0);
  assert.equal(rocketResults.videos.length, 1);
  assert.equal(rocketResults.studyNotesAndMaps.length, 1);
  assert.equal(rocketResults.studyCardsAndQuizzes.length, 1);
  assert.equal(rocketResults.tutorSessions.length, 1);
  assert.equal(rocketResults.pdfs.length, 1);
  assert.equal(rocketResults.topics.length, 1);
});

test('computeLibraryStats and continue progress calculate accurate metrics', () => {
  const ep = makeEpisode({
    actualDurationSec: 200,
    isFavorite: true,
    isDownloaded: true,
    mediaType: 'video',
  });
  assert.equal(getEpisodeContinueProgressPct(ep, 50), 25);
  assert.equal(getEpisodeContinueProgressPct(ep, 0), 0);

  const stats = computeLibraryStats({
    episodes: [ep],
    pdfs: [],
    studyArtifacts: [makeArtifact({ isFavorite: true })],
    metrics: { listeningTimeSec: 120, learningTimeSec: 360 },
  });
  assert.equal(stats.totalPodcasts, 0);
  assert.equal(stats.totalVideos, 1);
  assert.equal(stats.totalStudyItems, 1);
  assert.equal(stats.totalDownloads, 1);
  assert.equal(stats.totalFavorites, 2);
  assert.equal(stats.totalLearningSec, 360);
  assert.equal(formatBytesCompact(512000), '500 KB');
  assert.equal(formatBytesCompact(2 * 1024 * 1024), '2.0 MB');
});
