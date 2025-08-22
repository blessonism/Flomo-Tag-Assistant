/**
 * 层级标签识别（路径优先 + 分隔符保留）测试
 */

describe('Tag hierarchy (path-based)', () => {
  // 以 CommonJS 方式加载 class 定义（在扩展中为全局，但测试环境需导出或 eval）
  let TagAnalyzer;
  beforeAll(() => {
    const fs = require('fs');
    const path = require('path');
    const code = fs.readFileSync(path.join(__dirname, '../background/tagAnalyzer.js'), 'utf8');
    // 在测试沙箱中执行，暴露 TagAnalyzer 到 this 或全局
    // eslint-disable-next-line no-new-func
    const fn = new Function(code + '\nreturn typeof TagAnalyzer!=="undefined"? TagAnalyzer: (typeof window!=="undefined"? window.TagAnalyzer: undefined);');
    TagAnalyzer = fn();
    expect(TagAnalyzer).toBeTruthy();
  });

  test('应识别路径层级：句子 -> 句子/安慰、句子/礼貌、句子/love、句子/love/down、句子/love/up', () => {
    const tags = ['句子', '句子/安慰', '句子/礼貌', '句子/王小波', '句子/祝福', '句子/love', '句子/love/down', '句子/love/up'];
    const groups = TagAnalyzer.detectHierarchicalRelationships(tags);
    // 调试输出
    // eslint-disable-next-line no-console
    console.log('HIER_GROUPS', JSON.stringify(groups, null, 2));
    const target = groups.find(g => Array.isArray(g.tags) && g.tags.includes('句子') && g.tags.includes('句子/安慰') && g.tags.includes('句子/love/down'));
    expect(target).toBeTruthy();
    expect(target.primaryTag === '句子' || target.primaryTag === '句子').toBeTruthy();
    // 层级应包含多级
    const maxLevel = Math.max(...(target.hierarchy||[]).map(h => h.level));
    expect(maxLevel).toBeGreaterThanOrEqual(2);
  });

  test('应避免将无分隔符的相似词误判为层级', () => {
    const tags = ['句子王小波', '句子', '王小波'];
    const groups = TagAnalyzer.detectHierarchicalRelationships(tags);
    // 不应产生把“句子王小波”并入“句子”的层级簇（没有分隔符）
    const bad = groups.find(g => g.tags.includes('句子') && g.tags.includes('句子王小波'));
    expect(bad).toBeFalsy();
  });
});

