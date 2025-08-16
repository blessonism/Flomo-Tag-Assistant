/**
 * Jest测试环境设置
 */

// Mock Chrome APIs
global.chrome = {
  storage: {
    local: {
      get: jest.fn(),
      set: jest.fn(),
      remove: jest.fn(),
      clear: jest.fn(),
      getBytesInUse: jest.fn(),
      QUOTA_BYTES: 10485760 // 10MB
    },
    sync: {
      get: jest.fn(),
      set: jest.fn(),
      remove: jest.fn(),
      clear: jest.fn()
    }
  },
  runtime: {
    sendMessage: jest.fn(),
    onMessage: {
      addListener: jest.fn(),
      removeListener: jest.fn()
    },
    onInstalled: {
      addListener: jest.fn()
    },
    onStartup: {
      addListener: jest.fn()
    },
    getURL: jest.fn()
  },
  tabs: {
    query: jest.fn(),
    sendMessage: jest.fn(),
    create: jest.fn()
  },
  scripting: {
    executeScript: jest.fn()
  }
};

// Mock DOM APIs
global.document = {
  createElement: jest.fn(() => ({
    style: {},
    classList: {
      add: jest.fn(),
      remove: jest.fn(),
      contains: jest.fn(),
      toggle: jest.fn()
    },
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    appendChild: jest.fn(),
    removeChild: jest.fn(),
    querySelector: jest.fn(),
    querySelectorAll: jest.fn(() => []),
    setAttribute: jest.fn(),
    getAttribute: jest.fn(),
    textContent: '',
    innerHTML: ''
  })),
  querySelector: jest.fn(),
  querySelectorAll: jest.fn(() => []),
  getElementById: jest.fn(),
  body: {
    appendChild: jest.fn(),
    removeChild: jest.fn()
  },
  head: {
    appendChild: jest.fn()
  },
  readyState: 'complete',
  addEventListener: jest.fn()
};

global.window = {
  location: {
    href: 'https://flomoapp.com',
    hostname: 'flomoapp.com',
    pathname: '/',
    search: ''
  },
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  dispatchEvent: jest.fn(),
  setTimeout: setTimeout,
  clearTimeout: clearTimeout,
  setInterval: setInterval,
  clearInterval: clearInterval
};

global.navigator = {
  userAgent: 'Mozilla/5.0 (Chrome Extension Test)'
};

// Mock fetch
global.fetch = jest.fn(() =>
  Promise.resolve({
    ok: true,
    status: 200,
    json: () => Promise.resolve({}),
    text: () => Promise.resolve('')
  })
);

// Mock console methods for testing
global.console = {
  ...console,
  log: jest.fn(),
  warn: jest.fn(),
  error: jest.fn()
};

// Helper functions for tests
global.createMockNote = (id, content, tags = []) => ({
  id: id || 'test-note-' + Math.random().toString(36).substr(2, 9),
  content: content || 'Test note content',
  tags: tags,
  createdAt: new Date(),
  element: document.createElement('div'),
  wordCount: content ? content.split(/\s+/).length : 0
});

global.createMockElement = (tagName = 'div', attributes = {}) => {
  const element = document.createElement(tagName);
  Object.entries(attributes).forEach(([key, value]) => {
    element.setAttribute(key, value);
  });
  return element;
};

global.mockStorageData = {};

// Reset storage mock data before each test
beforeEach(() => {
  global.mockStorageData = {};
  
  chrome.storage.local.get.mockImplementation((keys) => {
    if (typeof keys === 'string') {
      return Promise.resolve({ [keys]: global.mockStorageData[keys] });
    }
    if (Array.isArray(keys)) {
      const result = {};
      keys.forEach(key => {
        if (Object.prototype.hasOwnProperty.call(global.mockStorageData, key)) {
          result[key] = global.mockStorageData[key];
        }
      });
      return Promise.resolve(result);
    }
    return Promise.resolve(global.mockStorageData);
  });

  chrome.storage.local.set.mockImplementation((data) => {
    Object.assign(global.mockStorageData, data);
    return Promise.resolve();
  });

  chrome.storage.local.remove.mockImplementation((keys) => {
    if (typeof keys === 'string') {
      delete global.mockStorageData[keys];
    } else if (Array.isArray(keys)) {
      keys.forEach(key => delete global.mockStorageData[key]);
    }
    return Promise.resolve();
  });

  chrome.storage.local.clear.mockImplementation(() => {
    global.mockStorageData = {};
    return Promise.resolve();
  });
});

// Clean up after each test
afterEach(() => {
  jest.clearAllMocks();
});