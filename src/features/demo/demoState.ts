export const DEMO_CREDENTIALS = {
  email: 'demo@moa.test',
  password: 'moa-demo-2026',
} as const;

export const DEMO_STORAGE_KEY = 'moa.demo.v1';
const STORAGE_VERSION = 1;

export type DemoProfile = {
  displayName: string;
  username: string;
  bio: string;
  location: string;
};

export type DemoComment = {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
};

export type DemoPost = {
  id: string;
  authorId: string;
  authorName: string;
  username: string;
  body: string;
  topic: string;
  createdAt: string;
  likes: string[];
  comments: DemoComment[];
  isSaved: boolean;
};

export type DemoState = {
  isDemo: boolean;
  profile: DemoProfile;
  following: string[];
  posts: DemoPost[];
};

export type DemoAction =
  | { type: 'session/start' }
  | { type: 'session/end' }
  | { type: 'post/create'; id: string; body: string; topic: string; createdAt: string }
  | { type: 'post/toggle-like'; postId: string }
  | { type: 'post/add-comment'; postId: string; id: string; body: string; createdAt: string }
  | { type: 'user/toggle-follow'; username: string }
  | { type: 'post/toggle-save'; postId: string }
  | { type: 'profile/update'; profile: Partial<DemoProfile> }
  | { type: 'demo/reset' };

export function createInitialDemoState(): DemoState {
  return {
    isDemo: false,
    profile: {
      displayName: 'MOA Demo',
      username: 'demo.moa',
      bio: 'Here to meet people who love the same things.',
      location: 'New York, USA',
    },
    following: [],
    posts: [
      {
        id: 'sample-mina', authorId: 'user-mina', authorName: 'Mina Park', username: 'mina.moves',
        body: 'A quiet morning walk along the Han River. Anyone know a good coffee spot nearby?',
        topic: 'Travel', createdAt: '2026-12-04T09:30:00.000Z', likes: ['member-a', 'member-b', 'member-c'],
        comments: [
          { id: 'mina-comment-1', authorId: 'user-alex', authorName: 'Alex Rivera', body: 'Try the little cafe near Yeouinaru!', createdAt: '2026-12-04T10:00:00.000Z' },
          { id: 'mina-comment-2', authorId: 'user-jules', authorName: 'Jules Martin', body: 'The riverside walk is beautiful in the morning.', createdAt: '2026-12-04T10:10:00.000Z' },
        ], isSaved: false,
      },
      {
        id: 'sample-alex', authorId: 'user-alex', authorName: 'Alex Rivera', username: 'alexlearnskorean',
        body: 'Today’s small win: I finally ordered lunch in Korean without switching to English ☀️',
        topic: 'Language Exchange', createdAt: '2026-12-03T14:15:00.000Z', likes: ['member-a', 'member-b'],
        comments: [{ id: 'alex-comment-1', authorId: 'user-mina', authorName: 'Mina Park', body: 'That is a big win. 축하해요!', createdAt: '2026-12-03T14:30:00.000Z' }], isSaved: false,
      },
    ],
  };
}

function updatePost(state: DemoState, postId: string, update: (post: DemoPost) => DemoPost): DemoState {
  if (!state.posts.some((post) => post.id === postId)) return state;
  return { ...state, posts: state.posts.map((post) => post.id === postId ? update(post) : post) };
}

export function demoReducer(state: DemoState, action: DemoAction): DemoState {
  switch (action.type) {
    case 'session/start':
      return state.isDemo ? state : { ...state, isDemo: true };
    case 'session/end':
      return state.isDemo ? { ...state, isDemo: false } : state;
    case 'post/create': {
      const body = action.body.trim();
      if (!body) return state;
      const post: DemoPost = {
        id: action.id, authorId: 'demo-user', authorName: state.profile.displayName, username: state.profile.username,
        body, topic: action.topic, createdAt: action.createdAt, likes: [], comments: [], isSaved: false,
      };
      return { ...state, posts: [post, ...state.posts] };
    }
    case 'post/toggle-like':
      return updatePost(state, action.postId, (post) => ({
        ...post,
        likes: post.likes.includes('demo-user') ? post.likes.filter((id) => id !== 'demo-user') : [...post.likes, 'demo-user'],
      }));
    case 'post/add-comment': {
      const body = action.body.trim();
      if (!body) return state;
      return updatePost(state, action.postId, (post) => ({
        ...post,
        comments: [...post.comments, { id: action.id, authorId: 'demo-user', authorName: state.profile.displayName, body, createdAt: action.createdAt }],
      }));
    }
    case 'user/toggle-follow': {
      const username = action.username.trim().replace(/^@/, '').toLowerCase();
      if (!username) return state;
      return { ...state, following: state.following.includes(username) ? state.following.filter((item) => item !== username) : [...state.following, username] };
    }
    case 'post/toggle-save':
      return updatePost(state, action.postId, (post) => ({ ...post, isSaved: !post.isSaved }));
    case 'profile/update': {
      const profile = { ...state.profile };
      for (const key of ['displayName', 'bio', 'location'] as const) {
        const value = action.profile[key];
        if (typeof value === 'string' && (key !== 'displayName' || value.trim())) profile[key] = value.trim();
      }
      return { ...state, profile };
    }
    case 'demo/reset':
      return { ...createInitialDemoState(), isDemo: state.isDemo };
  }
}

export function readDemoState(storage: Storage | null): DemoState {
  if (!storage) return createInitialDemoState();
  try {
    const raw = storage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return createInitialDemoState();
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !('version' in parsed) || !('state' in parsed)) return createInitialDemoState();
    const record = parsed as { version?: unknown; state?: unknown };
    if (record.version !== STORAGE_VERSION || !record.state || typeof record.state !== 'object') return createInitialDemoState();
    const state = record.state as Partial<DemoState>;
    if (typeof state.isDemo !== 'boolean' || !state.profile || !Array.isArray(state.posts) || !Array.isArray(state.following)) return createInitialDemoState();
    return state as DemoState;
  } catch {
    return createInitialDemoState();
  }
}

export function writeDemoState(storage: Storage | null, state: DemoState): boolean {
  if (!storage) return false;
  try {
    storage.setItem(DEMO_STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, state }));
    return true;
  } catch {
    return false;
  }
}
