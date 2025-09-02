/**
 * 标签分析器
 * 实现本地算法和AI辅助的标签分析功能
 */

class TagAnalyzer { // eslint-disable-line no-unused-vars
  static SIMILARITY_ALGORITHMS = {
    LEVENSHTEIN: 'levenshtein',
    JACCARD: 'jaccard',
    SEMANTIC: 'semantic',
    HYBRID: 'hybrid'
  };

  static DEFAULT_THRESHOLDS = {
    similarity: 0.8,
    semantic: 0.85,
    hierarchy: 0.9,
    merge: 0.95
  };

  /**
   * 查找相似标签
   */
  static async findSimilarTags(tags, threshold = 0.8, algorithm = 'hybrid') {
    try {
      console.log(`开始分析 ${tags.length} 个标签的相似性...`);

      const similarGroups = [];
      const processed = new Set();

      for (let i = 0; i < tags.length; i++) {
        const tag1 = tags[i];

        if (processed.has(tag1)) continue;

        const similarTags = [tag1];

        for (let j = i + 1; j < tags.length; j++) {
          const tag2 = tags[j];

          if (processed.has(tag2)) continue;

          const similarity = await this.calculateSimilarity(tag1, tag2, algorithm);

          if (similarity >= threshold) {
            similarTags.push(tag2);
            processed.add(tag2);
          }
        }

        if (similarTags.length > 1) {
          const groupSimilarity = this.calculateGroupSimilarity(similarTags, algorithm);
          const group = {
            tags: similarTags,
            similarity: groupSimilarity,
            reason: this.determineSimilarityReason(similarTags),
            suggestedAction: this.suggestAction(similarTags, groupSimilarity),
            primaryTag: this.selectPrimaryTag(similarTags)
          };

          similarGroups.push(group);
        }

        processed.add(tag1);
      }

      console.log(`发现 ${similarGroups.length} 个相似标签组`);
      return similarGroups.sort((a, b) => b.similarity - a.similarity);
    } catch (error) {
      throw new Error(`查找相似标签失败: ${error.message}`);
    }
  }

  /**
   * 查找重复标签
   */
  static async findDuplicateTags(tags, options = {}) {
    try {
      const duplicateGroups = [];
      const exact = new Map();
      const fuzzy = new Map();

      // 1. 精确重复检测（包括emoji变体）
      tags.forEach(tag => {
        const normalized = this.normalizeTag(tag);
        if (!exact.has(normalized)) {
          exact.set(normalized, []);
        }
        exact.get(normalized).push(tag);
      });

      // 收集精确重复
      exact.forEach((tagList, _normalized) => {
        if (tagList.length > 1) {
          // 🔧 检查是否包含emoji变体
          const hasEmojiVariants = tagList.some(tag1 =>
            tagList.some(tag2 => tag1 !== tag2 && this.areEmojiVariants(tag1, tag2))
          );

          duplicateGroups.push({
            type: 'exact',
            tags: tagList,
            similarity: 1.0,
            reason: hasEmojiVariants ? 'emoji变体或格式差异' : '完全相同或仅大小写/空格差异',
            suggestedAction: 'merge',
            primaryTag: this.selectPrimaryTag(tagList),
            isEmojiVariant: hasEmojiVariants
          });
        }
      });

      // 2. 模糊重复检测
      const remainingTags = tags.filter(tag => {
        const normalized = this.normalizeTag(tag);
        const exactGroup = exact.get(normalized);
        return !exactGroup || exactGroup.length === 1;
      });

      for (let i = 0; i < remainingTags.length; i++) {
        for (let j = i + 1; j < remainingTags.length; j++) {
          const tag1 = remainingTags[i];
          const tag2 = remainingTags[j];

          const similarity = await this.calculateSimilarity(tag1, tag2, 'hybrid');

          if (similarity >= (options.fuzzyThreshold || 0.9)) {
            const key = [tag1, tag2].sort().join('|');
            if (!fuzzy.has(key)) {
              fuzzy.set(key, {
                tags: [tag1, tag2],
                similarity,
                reason: this.determineSimilarityReason([tag1, tag2]),
                suggestedAction: similarity >= 0.95 ? 'merge' : 'review',
                primaryTag: this.selectPrimaryTag([tag1, tag2])
              });
            }
          }
        }
      }

      // 3. 层级关系检测
      const hierarchyGroups = this.detectHierarchicalRelationships(remainingTags);

      return {
        exact: duplicateGroups,
        fuzzy: Array.from(fuzzy.values()),
        hierarchy: hierarchyGroups,
        statistics: {
          totalTags: tags.length,
          exactDuplicates: duplicateGroups.length,
          fuzzyDuplicates: fuzzy.size,
          hierarchicalRelations: hierarchyGroups.length
        }
      };
    } catch (error) {
      throw new Error(`查找重复标签失败: ${error.message}`);
    }
  }

  /**
   * 计算标签相似性
   */
  static async calculateSimilarity(tag1, tag2, algorithm = 'hybrid') {
    const scores = {};

    // 字符串相似性
    scores.levenshtein = this.levenshteinSimilarity(tag1, tag2);
    scores.jaccard = this.jaccardSimilarity(tag1, tag2);

    // 语义相似性（如果可用）
    try {
      scores.semantic = await this.semanticSimilarity(tag1, tag2);
    } catch {
      scores.semantic = 0;
    }

    switch (algorithm) {
      case this.SIMILARITY_ALGORITHMS.LEVENSHTEIN:
        return scores.levenshtein;

      case this.SIMILARITY_ALGORITHMS.JACCARD:
        return scores.jaccard;

      case this.SIMILARITY_ALGORITHMS.SEMANTIC:
        return scores.semantic;

      case this.SIMILARITY_ALGORITHMS.HYBRID:
      default: {
        // 混合算法：结合多种指标
        const weights = {
          levenshtein: 0.4,
          jaccard: 0.3,
          semantic: 0.3
        };

        return (scores.levenshtein * weights.levenshtein +
                scores.jaccard * weights.jaccard +
                scores.semantic * weights.semantic);
      }
    }
  }

  /**
   * Levenshtein距离相似性
   */
  static levenshteinSimilarity(str1, str2) {
    const norm1 = this.normalizeTag(str1);
    const norm2 = this.normalizeTag(str2);

    if (norm1 === norm2) return 1.0;

    const distance = this.levenshteinDistance(norm1, norm2);
    const maxLength = Math.max(norm1.length, norm2.length);

    return maxLength === 0 ? 1.0 : (maxLength - distance) / maxLength;
  }

  /**
   * Levenshtein距离算法
   */
  static levenshteinDistance(str1, str2) {
    const matrix = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(null));

    for (let i = 0; i <= str1.length; i++) matrix[0][i] = i;
    for (let j = 0; j <= str2.length; j++) matrix[j][0] = j;

    for (let j = 1; j <= str2.length; j++) {
      for (let i = 1; i <= str1.length; i++) {
        const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
        matrix[j][i] = Math.min(
          matrix[j][i - 1] + 1,     // 删除
          matrix[j - 1][i] + 1,     // 插入
          matrix[j - 1][i - 1] + indicator  // 替换
        );
      }
    }

    return matrix[str2.length][str1.length];
  }

  /**
   * Jaccard相似性
   */
  static jaccardSimilarity(str1, str2) {
    const set1 = new Set(this.getCharacterBigrams(this.normalizeTag(str1)));
    const set2 = new Set(this.getCharacterBigrams(this.normalizeTag(str2)));

    const intersection = new Set([...set1].filter(x => set2.has(x)));
    const union = new Set([...set1, ...set2]);

    return union.size === 0 ? 0 : intersection.size / union.size;
  }

  /**
   * 获取字符二元组
   */
  static getCharacterBigrams(str) {
    const bigrams = [];
    for (let i = 0; i < str.length - 1; i++) {
      bigrams.push(str.substring(i, i + 2));
    }
    return bigrams;
  }

  /**
   * 语义相似性（使用OpenAI）
   */
  static async semanticSimilarity(tag1, tag2) {
    try {
      // 检查缓存
      const cacheKey = `semantic_${this.normalizeTag(tag1)}_${this.normalizeTag(tag2)}`;
      const cached = await CacheManager.getCacheItem(cacheKey);

      if (cached !== null) {
        return cached;
      }

      // 构建简单的语义比较提示
      const prompt = `请比较以下两个标签的语义相似度，返回0到1之间的数值，1表示完全相同，0表示完全不同：

标签1: "${tag1}"
标签2: "${tag2}"

只返回数字，不要其他内容。`;

      const response = await OpenAIService.callChatCompletion(prompt, {
        maxTokens: 10,
        temperature: 0.1
      });

      const similarity = parseFloat(response.trim()) || 0;
      const validSimilarity = Math.max(0, Math.min(1, similarity));

      // 缓存结果
      await CacheManager.storeCache(cacheKey, validSimilarity, 168); // 缓存7天

      return validSimilarity;
    } catch (error) {
      console.warn('语义相似性计算失败，使用字符串相似性:', error);
      return this.levenshteinSimilarity(tag1, tag2);
    }
  }

  /**
   * 标签标准化（用于去重检测）
   */
  static normalizeTag(tag) {
    // 🔧 使用新的emoji感知规范化
    if (window.FlomoDOM?.TextCleaner?.normalizeTagForDeduplication) {
      return window.FlomoDOM.TextCleaner.normalizeTagForDeduplication(tag);
    }

    // 回退到原有逻辑
    return tag
      .toLowerCase()
      .trim()
      .replace(/\s+/g, ' ')
      // 保留中文、英文、数字、空格以及层级/命名分隔符：/ - _
      .replace(/[^\w\u4e00-\u9fff\s\/\-]/g, '');
  }

  /**
   * 🔧 检查标签是否为emoji变体
   */
  static areEmojiVariants(tag1, tag2) {
    if (window.FlomoDOM?.TextCleaner?.areEmojiVariants) {
      return window.FlomoDOM.TextCleaner.areEmojiVariants(tag1, tag2);
    }
    return false;
  }

  /**
   * 检测层级关系
   */
  static detectHierarchicalRelationships(tags) {
    // 1) 路径优先：利用包含'/'的路径构建簇
    const pathClusters = this.groupByPathHierarchy(tags);
    const covered = new Set();
    for (const c of pathClusters) for (const t of c.tags) covered.add(t);

    // 2) 旧逻辑补充：对未覆盖项用字符串包含+分隔符判断
    const fallbackGroups = [];
    const processed = new Set(covered);
    for (const tag of tags) {
      if (processed.has(tag)) continue;
      const related = this.findHierarchicallyRelated(tag, tags.filter(t => !covered.has(t)));
      if (related.length > 1) {
        fallbackGroups.push({
          type: 'hierarchy',
          tags: related,
          similarity: 0.9,
          reason: '具有层级包含关系',
          suggestedAction: 'hierarchy',
          primaryTag: this.selectPrimaryTag(related),
          hierarchy: this.buildHierarchy(related)
        });
        related.forEach(relatedTag => processed.add(relatedTag));
      }
    }

    // 3) 合并并按标签数/层级深度排序
    const all = [...pathClusters, ...fallbackGroups];
    // 去重：按 tags 排序后的 key
    const seen = new Set();
    const deduped = [];
    for (const g of all) {
      const key = g.tags.slice().sort().join('|');
      if (seen.has(key)) continue; seen.add(key); deduped.push(g);
    }
    return deduped.sort((a,b)=> (b.tags.length - a.tags.length) || (a.primaryTag.length - b.primaryTag.length));
  }

  /**
   * 基于路径的层级聚合：优先利用包含'/'的路径标签构建父子/祖孙簇
   * 返回数组：[{ type:'hierarchy', tags:[...], similarity:0.9, reason:'路径层级', suggestedAction:'hierarchy', primaryTag:'...', hierarchy:[{tag,level,parent?}] }]
   */
  static groupByPathHierarchy(tags) {
    if (!Array.isArray(tags) || tags.length === 0) return [];
    const raw = Array.from(new Set(tags.map(t => (t||'').toString().trim()).filter(Boolean)));
    // 按顶层根段聚合（如 '句子'），簇包含其所有后代路径（含自身）
    const byRoot = new Map(); // key: head segment; value: Set of paths under the head

    const addToRoot = (head, path) => {
      if (!byRoot.has(head)) byRoot.set(head, new Set());
      byRoot.get(head).add(path);
    };

    for (const t of raw) {
      if (t.includes('/')) {
        const parts = t.split('/');
        const head = parts[0];
        // 将所有前缀（含 head、自身）都加入 head 簇
        for (let i = 1; i <= parts.length; i++) {
          addToRoot(head, parts.slice(0, i).join('/'));
        }
      } else {
        // 顶层：自成一簇（可能后续由其它项补全）
        addToRoot(t, t);
      }
    }

    // 生成簇：仅输出那些包含>1项的根组
    const clusters = [];
    for (const [root, set] of byRoot.entries()) {
      const items = Array.from(set).sort((a, b) => a.length - b.length);
      if (items.length <= 1) continue;
      const hier = items.map(p => ({
        tag: p,
        level: Math.max(0, p.split('/').length - 1),
        parent: (() => {
          const parts = p.split('/');
          return parts.length > 1 ? parts.slice(0, parts.length - 1).join('/') : null;
        })()
      }));
      clusters.push({
        type: 'hierarchy',
        tags: items,
        similarity: 0.9,
        reason: '路径层级',
        suggestedAction: 'hierarchy',
        primaryTag: root,
        hierarchy: hier
      });
    }
    // 让顶层更短的优先显示
    return clusters.sort((a, b) => a.primaryTag.length - b.primaryTag.length);
  }



  /**
   * 查找层级相关的标签
   */
  static findHierarchicallyRelated(baseTag, allTags) {
    const related = [baseTag];
    const normalizedBase = this.normalizeTag(baseTag);

    for (const tag of allTags) {
      if (tag === baseTag) continue;

      const normalizedTag = this.normalizeTag(tag);

      // 检查是否为父子关系
      if (normalizedTag.includes(normalizedBase) || normalizedBase.includes(normalizedTag)) {
        // 确保是真正的层级关系而不是偶然包含
        if (this.isGenuineHierarchy(normalizedBase, normalizedTag)) {
          related.push(tag);
        }
      }
    }

    return related;
  }

  /**
   * 判断是否为真正的层级关系
   */
  static isGenuineHierarchy(tag1, tag2) {
    const longer = tag1.length > tag2.length ? tag1 : tag2;
    const shorter = tag1.length > tag2.length ? tag2 : tag1;

    // 层级关系的特征：
    // 1. 长度差异显著
    if (longer.length - shorter.length < 2) return false;

    // 2. 包含关系
    if (!longer.includes(shorter)) return false;

    // 3. 分隔符检查（如斜杠、空格等）
    const separators = ['/', ' ', '-', '_'];
    const hasSeparator = separators.some(sep => longer.includes(sep));

    return hasSeparator;
  }

  /**
   * 构建层级结构
   */
  static buildHierarchy(tags) {
    const normalized = tags.map(tag => ({
      original: tag,
      normalized: this.normalizeTag(tag)
    }));

    // 按长度排序，短的在前（更通用的标签）
    normalized.sort((a, b) => a.normalized.length - b.normalized.length);

    const hierarchy = [];
    for (let i = 0; i < normalized.length; i++) {
      const level = this.calculateHierarchyLevel(normalized[i].normalized, normalized);
      hierarchy.push({
        tag: normalized[i].original,
        level: level,
        parent: level > 0 ? this.findParent(normalized[i].normalized, normalized.slice(0, i)) : null
      });
    }

    return hierarchy;
  }

  /**
   * 计算层级级别
   */
  static calculateHierarchyLevel(tag, allTags) {
    let level = 0;
    for (const other of allTags) {
      if (other.normalized !== tag && tag.includes(other.normalized)) {
        level++;
      }
    }
    return level;
  }

  /**
   * 查找父标签
   */
  static findParent(tag, possibleParents) {
    for (const parent of possibleParents) {
      if (tag.includes(parent.normalized) && tag !== parent.normalized) {
        return parent.original;
      }
    }
    return null;
  }

  /**
   * 计算组相似性
   */
  static calculateGroupSimilarity(tags, _algorithm = 'hybrid') {
    if (tags.length < 2) return 1.0;

    let totalSimilarity = 0;
    let pairCount = 0;

    for (let i = 0; i < tags.length; i++) {
      for (let j = i + 1; j < tags.length; j++) {
        totalSimilarity += this.levenshteinSimilarity(tags[i], tags[j]);
        pairCount++;
      }
    }

    return pairCount > 0 ? totalSimilarity / pairCount : 0;
  }

  /**
   * 确定相似性原因
   */
  static determineSimilarityReason(tags) {
    if (tags.length < 2) return '未知';

    const reasons = [];

    // 检查是否为拼写变体
    const normalized = tags.map(tag => this.normalizeTag(tag));
    if (new Set(normalized).size === 1) {
      reasons.push('拼写变体或格式差异');
    }

    // 检查是否为同义词
    const semanticSimilarity = tags.every(tag =>
      tags.every(otherTag =>
        tag === otherTag || this.levenshteinSimilarity(tag, otherTag) > 0.7
      )
    );

    if (semanticSimilarity) {
      reasons.push('可能为同义词或近义词');
    }

    // 检查是否为层级关系
    const hasHierarchy = tags.some(tag =>
      tags.some(otherTag =>
        tag !== otherTag && (tag.includes(otherTag) || otherTag.includes(tag))
      )
    );

    if (hasHierarchy) {
      reasons.push('具有层级包含关系');
    }

    return reasons.length > 0 ? reasons.join('；') : '字符相似性较高';
  }

  /**
   * 建议操作类型
   */
  static suggestAction(tags, similarity) {
    if (similarity >= 0.95) {
      return 'merge'; // 合并
    } else if (similarity >= 0.8) {
      return 'review'; // 人工审查
    } else {
      return 'keep'; // 保持分离
    }
  }

  /**
   * 选择主标签（emoji感知版）
   */
  static selectPrimaryTag(tags) {
    if (tags.length === 0) return null;
    if (tags.length === 1) return tags[0];

    // 🔧 优化选择策略：
    // 1. 优先选择不带emoji的版本（更通用）
    // 2. 最短的标签（通常更通用）
    // 3. 最常见的格式
    // 4. 字母顺序

    // 检查是否有emoji变体
    const withoutEmoji = tags.filter(tag => !/[\u{1F300}-\u{1F9FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/u.test(tag));
    const withEmoji = tags.filter(tag => /[\u{1F300}-\u{1F9FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/u.test(tag));

    // 如果有不带emoji的版本，优先从中选择
    if (withoutEmoji.length > 0) {
      const sortedByLength = [...withoutEmoji].sort((a, b) => a.length - b.length);
      const shortest = sortedByLength.filter(tag => tag.length === sortedByLength[0].length);

      if (shortest.length === 1) {
        return shortest[0];
      }

      // 如果有多个相同长度的，选择字母顺序最前的
      return shortest.sort()[0];
    }

    // 如果都带emoji，按原有逻辑选择
    const sortedByLength = [...tags].sort((a, b) => a.length - b.length);
    const shortest = sortedByLength.filter(tag => tag.length === sortedByLength[0].length);

    if (shortest.length === 1) {
      return shortest[0];
    }

    // 如果有多个相同长度的，选择字母顺序最前的
    return shortest.sort()[0];
  }

  /**
   * 合并标签
   */
  static async mergeTags(tagGroups, mergeStrategy = 'keep_primary') {
    try {
      const mergeResults = [];

      for (const group of tagGroups) {
        let primaryTag;

        switch (mergeStrategy) {
          case 'keep_primary':
            primaryTag = group.primaryTag || this.selectPrimaryTag(group.tags);
            break;
          case 'keep_shortest':
            primaryTag = group.tags.reduce((shortest, current) =>
              current.length < shortest.length ? current : shortest
            );
            break;
          case 'keep_longest':
            primaryTag = group.tags.reduce((longest, current) =>
              current.length > longest.length ? current : longest
            );
            break;
          default:
            primaryTag = group.primaryTag || group.tags[0];
        }

        const tagsToMerge = group.tags.filter(tag => tag !== primaryTag);

        mergeResults.push({
          primaryTag,
          mergedTags: tagsToMerge,
          originalGroup: group,
          mergeStrategy
        });
      }

      return mergeResults;
    } catch (error) {
      throw new Error(`合并标签失败: ${error.message}`);
    }
  }

  /**
   * 生成标签分析报告
   */
  static generateAnalysisReport(tags, duplicateResults, _similarGroups) {
    const report = {
      summary: {
        totalTags: tags.length,
        uniqueTags: new Set(tags.map(tag => this.normalizeTag(tag))).size,
        duplicateGroups: duplicateResults.exact.length + duplicateResults.fuzzy.length,
        hierarchicalGroups: duplicateResults.hierarchy.length,
        potentialSavings: this.calculatePotentialSavings(duplicateResults)
      },
      recommendations: [],
      statistics: {
        averageTagLength: tags.reduce((sum, tag) => sum + tag.length, 0) / tags.length,
        tagLengthDistribution: this.analyzeTagLengthDistribution(tags),
        characterDistribution: this.analyzeCharacterDistribution(tags)
      }
    };

    // 生成推荐
    if (duplicateResults.exact.length > 0) {
      report.recommendations.push({
        type: 'merge_exact',
        priority: 'high',
        description: `发现 ${duplicateResults.exact.length} 组完全重复的标签，建议立即合并`,
        impact: '立即减少标签数量，提高整理效率'
      });
    }

    if (duplicateResults.fuzzy.length > 0) {
      report.recommendations.push({
        type: 'review_similar',
        priority: 'medium',
        description: `发现 ${duplicateResults.fuzzy.length} 组相似标签，建议人工审查`,
        impact: '进一步优化标签体系'
      });
    }

    if (duplicateResults.hierarchy.length > 0) {
      report.recommendations.push({
        type: 'organize_hierarchy',
        priority: 'low',
        description: `发现 ${duplicateResults.hierarchy.length} 组层级关系标签，可考虑重新组织`,
        impact: '改善标签结构和可发现性'
      });
    }

    return report;
  }

  /**
   * 计算潜在节省
   */
  static calculatePotentialSavings(duplicateResults) {
    let savings = 0;

    duplicateResults.exact.forEach(group => {
      savings += group.tags.length - 1; // 每组保留一个
    });

    duplicateResults.fuzzy.forEach(group => {
      savings += Math.floor((group.tags.length - 1) * 0.8); // 80%可能被合并
    });

    return savings;
  }

  /**
   * 分析标签长度分布
   */
  static analyzeTagLengthDistribution(tags) {
    const distribution = {};

    tags.forEach(tag => {
      const length = tag.length;
      const bucket = Math.floor(length / 5) * 5; // 按5个字符分组
      const key = `${bucket}-${bucket + 4}`;
      distribution[key] = (distribution[key] || 0) + 1;
    });

    return distribution;
  }

  /**
   * 分析字符分布
   */
  static analyzeCharacterDistribution(tags) {
    let chinese = 0;
    let english = 0;
    let numbers = 0;
    let symbols = 0;

    tags.forEach(tag => {
      for (const char of tag) {
        if (/[\u4e00-\u9fff]/.test(char)) {
          chinese++;
        } else if (/[a-zA-Z]/.test(char)) {
          english++;
        } else if (/[0-9]/.test(char)) {
          numbers++;
        } else {
          symbols++;
        }
      }
    });

    const total = chinese + english + numbers + symbols;

    return {
      chinese: Math.round((chinese / total) * 100),
      english: Math.round((english / total) * 100),
      numbers: Math.round((numbers / total) * 100),
      symbols: Math.round((symbols / total) * 100)
    };
  }
}

console.log('TagAnalyzer 已加载');