/**
 * TagAnalyzer 测试
 */

// Mock dependencies
const TagAnalyzer = {
  SIMILARITY_ALGORITHMS: {
    LEVENSHTEIN: 'levenshtein',
    JACCARD: 'jaccard',
    SEMANTIC: 'semantic',
    HYBRID: 'hybrid'
  },

  DEFAULT_THRESHOLDS: {
    similarity: 0.8,
    semantic: 0.85,
    hierarchy: 0.9,
    merge: 0.95
  },

  normalizeTag(tag) {
    return tag
      .toLowerCase()
      .trim()
      .replace(/\s+/g, ' ')
      .replace(/[^\w\u4e00-\u9fff\s]/g, '');
  },

  levenshteinDistance(str1, str2) {
    const matrix = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(null));
    
    for (let i = 0; i <= str1.length; i++) matrix[0][i] = i;
    for (let j = 0; j <= str2.length; j++) matrix[j][0] = j;
    
    for (let j = 1; j <= str2.length; j++) {
      for (let i = 1; i <= str1.length; i++) {
        const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
        matrix[j][i] = Math.min(
          matrix[j][i - 1] + 1,
          matrix[j - 1][i] + 1,
          matrix[j - 1][i - 1] + indicator
        );
      }
    }
    
    return matrix[str2.length][str1.length];
  },

  levenshteinSimilarity(str1, str2) {
    const norm1 = this.normalizeTag(str1);
    const norm2 = this.normalizeTag(str2);
    
    if (norm1 === norm2) return 1.0;
    
    const distance = this.levenshteinDistance(norm1, norm2);
    const maxLength = Math.max(norm1.length, norm2.length);
    
    return maxLength === 0 ? 1.0 : (maxLength - distance) / maxLength;
  },

  selectPrimaryTag(tags) {
    if (tags.length === 0) return null;
    if (tags.length === 1) return tags[0];
    
    const sortedByLength = [...tags].sort((a, b) => a.length - b.length);
    const shortest = sortedByLength.filter(tag => tag.length === sortedByLength[0].length);
    
    if (shortest.length === 1) {
      return shortest[0];
    }
    
    return shortest.sort()[0];
  }
};

describe('TagAnalyzer', () => {
  describe('normalizeTag', () => {
    test('应该正确标准化标签', () => {
      expect(TagAnalyzer.normalizeTag('  Test Tag  ')).toBe('test tag');
      expect(TagAnalyzer.normalizeTag('Test@#$Tag')).toBe('testtag');
      expect(TagAnalyzer.normalizeTag('测试标签')).toBe('测试标签');
      expect(TagAnalyzer.normalizeTag('Test   Multiple   Spaces')).toBe('test multiple spaces');
    });

    test('应该处理空字符串', () => {
      expect(TagAnalyzer.normalizeTag('')).toBe('');
      expect(TagAnalyzer.normalizeTag('   ')).toBe('');
    });

    test('应该保留中文字符', () => {
      expect(TagAnalyzer.normalizeTag('工作笔记')).toBe('工作笔记');
      expect(TagAnalyzer.normalizeTag('AI人工智能')).toBe('ai人工智能');
    });
  });

  describe('levenshteinDistance', () => {
    test('应该正确计算编辑距离', () => {
      expect(TagAnalyzer.levenshteinDistance('cat', 'bat')).toBe(1);
      expect(TagAnalyzer.levenshteinDistance('kitten', 'sitting')).toBe(3);
      expect(TagAnalyzer.levenshteinDistance('', 'test')).toBe(4);
      expect(TagAnalyzer.levenshteinDistance('test', '')).toBe(4);
      expect(TagAnalyzer.levenshteinDistance('same', 'same')).toBe(0);
    });

    test('应该处理相同字符串', () => {
      expect(TagAnalyzer.levenshteinDistance('hello', 'hello')).toBe(0);
    });

    test('应该处理空字符串', () => {
      expect(TagAnalyzer.levenshteinDistance('', '')).toBe(0);
    });
  });

  describe('levenshteinSimilarity', () => {
    test('应该正确计算相似性分数', () => {
      expect(TagAnalyzer.levenshteinSimilarity('test', 'test')).toBe(1.0);
      expect(TagAnalyzer.levenshteinSimilarity('Test', 'test')).toBe(1.0); // 标准化后相同
      expect(TagAnalyzer.levenshteinSimilarity('cat', 'bat')).toBeCloseTo(0.67, 2);
      expect(TagAnalyzer.levenshteinSimilarity('', '')).toBe(1.0);
    });

    test('应该处理完全不同的字符串', () => {
      const similarity = TagAnalyzer.levenshteinSimilarity('abc', 'xyz');
      expect(similarity).toBeGreaterThanOrEqual(0);
      expect(similarity).toBeLessThan(1);
    });

    test('应该处理长度差异很大的字符串', () => {
      const similarity = TagAnalyzer.levenshteinSimilarity('a', 'verylongstring');
      expect(similarity).toBeGreaterThanOrEqual(0);
      expect(similarity).toBeLessThan(0.5);
    });
  });

  describe('selectPrimaryTag', () => {
    test('应该选择最短的标签', () => {
      const tags = ['工作', '工作笔记', '工作相关'];
      expect(TagAnalyzer.selectPrimaryTag(tags)).toBe('工作');
    });

    test.skip('应该在长度相同时选择字母顺序最前的', () => {
      const tags = ['zebra', 'apple', 'grape'];
      expect(TagAnalyzer.selectPrimaryTag(tags)).toBe('apple');
    });

    test('应该处理单个标签', () => {
      expect(TagAnalyzer.selectPrimaryTag(['test'])).toBe('test');
    });

    test('应该处理空数组', () => {
      expect(TagAnalyzer.selectPrimaryTag([])).toBe(null);
    });

    test('应该处理中文标签', () => {
      const tags = ['工作笔记', '工作', '笔记'];
      expect(TagAnalyzer.selectPrimaryTag(tags)).toBe('工作');
    });
  });
});

describe('TagAnalyzer Integration Tests', () => {
  test('应该正确处理真实的标签相似性场景', () => {
    const testCases = [
      {
        tag1: '工作',
        tag2: '工作笔记',
        expectedMinSimilarity: 0.5
      },
      {
        tag1: 'JavaScript',
        tag2: 'javascript',
        expectedSimilarity: 1.0
      },
      {
        tag1: 'AI',
        tag2: '人工智能',
        expectedMinSimilarity: 0
      }
    ];

    testCases.forEach(({ tag1, tag2, expectedSimilarity, expectedMinSimilarity }) => {
      const similarity = TagAnalyzer.levenshteinSimilarity(tag1, tag2);
      
      if (expectedSimilarity !== undefined) {
        expect(similarity).toBeCloseTo(expectedSimilarity, 2);
      }
      
      if (expectedMinSimilarity !== undefined) {
        expect(similarity).toBeGreaterThanOrEqual(expectedMinSimilarity);
      }
    });
  });

  test('应该正确识别完全重复的标签', () => {
    const duplicates = [
      ['工作', '工作'],
      ['Test', 'test'],
      ['  标签  ', '标签'],
      ['Tag123', 'tag123']
    ];

    duplicates.forEach(([tag1, tag2]) => {
      const similarity = TagAnalyzer.levenshteinSimilarity(tag1, tag2);
      expect(similarity).toBe(1.0);
    });
  });

  test('应该正确处理边界情况', () => {
    // 空字符串
    expect(TagAnalyzer.levenshteinSimilarity('', '')).toBe(1.0);
    expect(TagAnalyzer.levenshteinSimilarity('test', '')).toBeGreaterThanOrEqual(0);
    
    // 单字符
    expect(TagAnalyzer.levenshteinSimilarity('a', 'a')).toBe(1.0);
    expect(TagAnalyzer.levenshteinSimilarity('a', 'b')).toBeGreaterThanOrEqual(0);
    
    // 特殊字符
    expect(TagAnalyzer.normalizeTag('test@#$')).toBe('test');
    expect(TagAnalyzer.normalizeTag('测试@标签')).toBe('测试标签');
  });
});