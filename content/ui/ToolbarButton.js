/**
 * 工具栏按钮
 * 负责创建和管理浮动工具栏按钮
 */

// 初始化命名空间
if (!window.FlomoUI) {
  window.FlomoUI = {};
}

window.FlomoUI.ToolbarButton = class ToolbarButton {
  static button = null;
  static isActive = false;
  static isDragging = false;
  static dragOffset = { x: 0, y: 0 };

  /**
   * 创建工具栏按钮
   * @returns {HTMLElement} 按钮元素
   */
  static create() {
    if (this.button) {
      return this.button;
    }

    const button = document.createElement('button');
    button.id = 'flomo-extension-toolbar-button';
    button.className = 'flomo-toolbar-button';
    button.innerHTML = '🏷️';
    button.title = '智能标签管理';

    // 可访问性属性
    button.setAttribute('aria-label', '智能标签管理 - 点击打开面板，方向键调整位置');
    button.setAttribute('role', 'button');
    button.setAttribute('tabindex', '0');

    document.body.appendChild(button);
    this.button = button;
    this.setupEventListeners();
    this.loadPosition(); // 恢复保存的位置
    
    console.log('工具栏按钮已创建');
    return button;
  }

  /**
   * 设置事件监听器
   */
  static setupEventListeners() {
    if (!this.button) return;

    // 点击切换面板 - 简化逻辑，移除拖拽状态检查
    this.button.addEventListener('click', (e) => {
      // 拖拽逻辑会处理自己的点击事件，这里只处理正常点击
      console.log('Button clicked');
      this.handleClick();
    });

    // 鼠标悬停效果
    this.button.addEventListener('mouseenter', () => {
      if (!this.isDragging) {
        this.button.style.transform += ' scale(1.05)';
      }
    });

    this.button.addEventListener('mouseleave', () => {
      if (!this.isDragging) {
        const transform = this.button.style.transform.replace(' scale(1.05)', '');
        this.button.style.transform = transform;
      }
    });

    // 拖拽功能
    this.setupDragListeners();
  }

  /**
   * 处理按钮点击
   */
  static handleClick() {
    // 触发点击事件，让外部处理
    this.button.dispatchEvent(new CustomEvent('toolbar:click'));
    
    // 切换激活状态
    this.toggleActive();
  }

  /**
   * 设置拖拽监听器
   */
  static setupDragListeners() {
    // 新的拖拽状态机
    let state = 'idle'; // idle -> pressing -> dragging -> released
    let startX = 0, startY = 0;
    let startTime = 0;
    let dragThreshold = 4; // 4px阈值区分点击与拖拽
    let pointerId = null;

    // 位置状态
    this.currentAnchor = 'right'; // 'left' | 'right'
    this.currentTopPct = 0.5; // 0.0 ~ 1.0
    const safeMargin = 12; // 安全区边距

    // Pointer Events 统一处理鼠标/触摸/触控笔
    this.button.addEventListener('pointerdown', (e) => {
      if (state !== 'idle' || e.button !== 0) return;

      e.preventDefault();
      state = 'pressing';
      pointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      startTime = Date.now();

      // 设置指针捕获，确保后续事件都能收到
      this.button.setPointerCapture(e.pointerId);
      this.button.style.userSelect = 'none';

      console.log('[ToolbarButton] 开始按压');
    });

    // Pointer 移动处理
    const handlePointerMove = (e) => {
      if (e.pointerId !== pointerId) return;

      const moveDistance = Math.sqrt(
        Math.pow(e.clientX - startX, 2) + Math.pow(e.clientY - startY, 2)
      );

      // 状态转换：pressing -> dragging
      if (state === 'pressing' && moveDistance > dragThreshold) {
        state = 'dragging';
        this.button.style.cursor = 'grabbing';
        this.button.style.transition = 'none';
        this.button.classList.add('dragging');

        // 阻止后续点击事件
        this.button.addEventListener('click', this.preventClick, { capture: true });
        console.log('[ToolbarButton] 开始拖拽');
      }

      if (state !== 'dragging') return;

      // 使用 rAF 合帧更新位置
      if (!this.animationFrame) {
        this.animationFrame = requestAnimationFrame(() => {
          this.updateButtonPosition(e.clientX, e.clientY);
          this.animationFrame = null;
        });
      }
    };

    // 位置更新方法
    this.updateButtonPosition = (clientX, clientY) => {
      const btnRect = this.button.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      const btnWidth = btnRect.width;
      const btnHeight = btnRect.height;

      // 计算按钮中心应该在的位置
      const centerX = clientX;
      const centerY = clientY;

      // 转换为左上角坐标
      const left = centerX - btnWidth / 2;
      const top = centerY - btnHeight / 2;

      // 边界限制（保留安全区）
      const minX = safeMargin;
      const maxX = viewportWidth - btnWidth - safeMargin;
      const minY = safeMargin;
      const maxY = viewportHeight - btnHeight - safeMargin;

      const clampedLeft = Math.max(minX, Math.min(left, maxX));
      const clampedTop = Math.max(minY, Math.min(top, maxY));

      // 直接设置 left/top，不使用 transform
      this.button.style.left = clampedLeft + 'px';
      this.button.style.top = clampedTop + 'px';
      this.button.style.right = 'auto';
      this.button.style.transform = 'none';
    };

    // Pointer 释放处理
    const handlePointerUp = (e) => {
      if (e.pointerId !== pointerId) return;

      const wasDragging = (state === 'dragging');
      const pressDuration = Date.now() - startTime;

      // 清理状态
      this.button.style.cursor = 'pointer';
      this.button.style.userSelect = 'auto';
      this.button.releasePointerCapture(e.pointerId);

      if (wasDragging) {
        // 拖拽结束：吸边处理
        this.snapToEdge();
        this.button.classList.remove('dragging');

        // 清理动画帧
        if (this.animationFrame) {
          cancelAnimationFrame(this.animationFrame);
          this.animationFrame = null;
        }

        // 延迟移除点击阻止器
        setTimeout(() => {
          this.button.removeEventListener('click', this.preventClick, { capture: true });
        }, 150);

        console.log('[ToolbarButton] 拖拽结束，已吸边');
      } else if (state === 'pressing' && pressDuration < 500) {
        // 短按且未拖拽：触发点击
        console.log('[ToolbarButton] 触发点击');
      }

      state = 'idle';
      pointerId = null;
    };

    // 吸边处理方法
    this.snapToEdge = () => {
      const btnRect = this.button.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      const btnWidth = btnRect.width;
      const btnHeight = btnRect.height;

      // 计算当前中心位置
      const centerX = btnRect.left + btnWidth / 2;
      const centerY = btnRect.top + btnHeight / 2;

      // 判断吸附到左边还是右边
      const isCloserToLeft = centerX < viewportWidth / 2;
      this.currentAnchor = isCloserToLeft ? 'left' : 'right';

      // 计算垂直位置百分比
      this.currentTopPct = Math.max(0, Math.min(1,
        (centerY - btnHeight / 2 - safeMargin) /
        (viewportHeight - btnHeight - 2 * safeMargin)
      ));

      // 应用吸边位置
      this.applyPosition(this.currentAnchor, this.currentTopPct, true);

      // 保存位置
      this.savePositionV2();
    };

    // 应用位置方法
    this.applyPosition = (anchor, topPct, withAnimation = false) => {
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      const btnWidth = this.button.offsetWidth;
      const btnHeight = this.button.offsetHeight;

      // 计算目标位置
      const targetLeft = anchor === 'left' ?
        safeMargin :
        viewportWidth - btnWidth - safeMargin;

      const availableHeight = viewportHeight - btnHeight - 2 * safeMargin;
      const targetTop = safeMargin + topPct * availableHeight;

      // 设置过渡动画
      if (withAnimation) {
        this.button.style.transition = 'left 0.12s ease-out, top 0.12s ease-out';
      }

      // 应用位置
      this.button.style.left = targetLeft + 'px';
      this.button.style.top = targetTop + 'px';
      this.button.style.right = 'auto';
      this.button.style.transform = 'none';

      // 清理过渡
      if (withAnimation) {
        setTimeout(() => {
          this.button.style.transition = '';
        }, 120);
      }
    };

    // 全局监听器
    document.addEventListener('pointermove', handlePointerMove, { passive: false });
    document.addEventListener('pointerup', handlePointerUp);

    // 键盘支持
    this.button.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        // 触发点击事件
        this.button.click();
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        // 微调位置
        const step = 8; // 8px步长
        const direction = e.key === 'ArrowUp' ? -1 : 1;

        const viewportHeight = window.innerHeight;
        const btnHeight = this.button.offsetHeight;
        const availableHeight = viewportHeight - btnHeight - 2 * safeMargin;
        const stepPct = step / availableHeight;

        this.currentTopPct = Math.max(0, Math.min(1, this.currentTopPct + direction * stepPct));
        this.applyPosition(this.currentAnchor, this.currentTopPct, true);
        this.savePositionV2();

        console.log(`[ToolbarButton] 键盘微调: ${e.key}, topPct: ${this.currentTopPct.toFixed(3)}`);
      }
    });

    // 窗口大小变化处理
    const handleResize = () => {
      // 重新应用当前位置，确保按钮不会超出边界
      this.applyPosition(this.currentAnchor, this.currentTopPct, false);
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
  }

  /**
   * 阻止点击事件的处理函数
   */
  static preventClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
  }

  /**
   * 设置激活状态
   * @param {boolean} active - 是否激活
   */
  static setActive(active) {
    if (!this.button) return;

    this.isActive = active;
    
    if (active) {
      this.button.classList.add('active');
    } else {
      this.button.classList.remove('active');
    }
  }

  /**
   * 切换激活状态
   */
  static toggleActive() {
    this.setActive(!this.isActive);
  }

  /**
   * 显示按钮
   */
  static show() {
    if (!this.button) return;
    this.button.style.display = 'flex';
  }

  /**
   * 隐藏按钮
   */
  static hide() {
    if (!this.button) return;
    this.button.style.display = 'none';
  }

  /**
   * 设置按钮位置
   * @param {object} position - 位置配置 {top?, right?, bottom?, left?}
   */
  static setPosition(position) {
    if (!this.button) return;

    const { top, right, bottom, left } = position;
    
    if (top !== undefined) this.button.style.top = top;
    if (right !== undefined) this.button.style.right = right;
    if (bottom !== undefined) this.button.style.bottom = bottom;
    if (left !== undefined) this.button.style.left = left;
  }

  /**
   * 设置按钮图标
   * @param {string} icon - 图标内容
   */
  static setIcon(icon) {
    if (!this.button) return;
    this.button.innerHTML = icon;
  }

  /**
   * 设置按钮标题
   * @param {string} title - 标题文本
   */
  static setTitle(title) {
    if (!this.button) return;
    this.button.title = title;
  }

  /**
   * 添加加载状态
   */
  static setLoading(loading) {
    if (!this.button) return;

    if (loading) {
      this.button.classList.add('loading');
      this.button.disabled = true;
      // 可以添加加载动画
      const originalContent = this.button.innerHTML;
      this.button.dataset.originalContent = originalContent;
      this.button.innerHTML = '⏳';
    } else {
      this.button.classList.remove('loading');
      this.button.disabled = false;
      if (this.button.dataset.originalContent) {
        this.button.innerHTML = this.button.dataset.originalContent;
        delete this.button.dataset.originalContent;
      }
    }
  }

  /**
   * 设置按钮样式
   * @param {object} styles - 样式对象
   */
  static setStyles(styles) {
    if (!this.button) return;

    Object.assign(this.button.style, styles);
  }

  /**
   * 添加CSS类
   * @param {string} className - 类名
   */
  static addClass(className) {
    if (!this.button) return;
    this.button.classList.add(className);
  }

  /**
   * 移除CSS类
   * @param {string} className - 类名
   */
  static removeClass(className) {
    if (!this.button) return;
    this.button.classList.remove(className);
  }

  /**
   * 销毁按钮
   */
  static destroy() {
    if (this.button && this.button.parentNode) {
      this.button.parentNode.removeChild(this.button);
    }
    this.button = null;
    this.isActive = false;
  }

  /**
   * 获取按钮元素
   * @returns {HTMLElement} 按钮元素
   */
  static getElement() {
    return this.button;
  }

  /**
   * 检查按钮是否激活
   * @returns {boolean} 是否激活
   */
  static isButtonActive() {
    return this.isActive;
  }

  /**
   * 添加事件监听器
   * @param {string} event - 事件名称
   * @param {Function} handler - 事件处理器
   */
  static addEventListener(event, handler) {
    if (!this.button) return;
    this.button.addEventListener(event, handler);
  }

  /**
   * 移除事件监听器
   * @param {string} event - 事件名称
   * @param {Function} handler - 事件处理器
   */
  static removeEventListener(event, handler) {
    if (!this.button) return;
    this.button.removeEventListener(event, handler);
  }

  /**
   * 保存按钮位置到localStorage (新版本)
   */
  static savePositionV2() {
    if (!this.button) return;

    const position = {
      version: 2,
      anchor: this.currentAnchor || 'right',
      topPct: this.currentTopPct || 0.5,
      timestamp: Date.now()
    };

    localStorage.setItem('flomo-toolbar-button-pos-v2', JSON.stringify(position));
    console.log('[ToolbarButton] 位置已保存:', position);
  }

  /**
   * 保存按钮位置到localStorage (兼容旧版本)
   */
  static savePosition() {
    // 调用新版本保存方法
    this.savePositionV2();
  }

  /**
   * 从localStorage加载按钮位置
   */
  static loadPosition() {
    if (!this.button) return;

    // 尝试加载新版本位置
    const savedPositionV2 = localStorage.getItem('flomo-toolbar-button-pos-v2');
    if (savedPositionV2) {
      try {
        const position = JSON.parse(savedPositionV2);

        if (position.version === 2 &&
            typeof position.anchor === 'string' &&
            typeof position.topPct === 'number') {

          // 验证数据有效性
          if ((position.anchor === 'left' || position.anchor === 'right') &&
              position.topPct >= 0 && position.topPct <= 1) {

            // 应用保存的位置
            this.applyPosition(position.anchor, position.topPct, false);
            console.log('[ToolbarButton] 已加载保存的位置:', position);
            return;
          }
        }
      } catch (error) {
        console.warn('[ToolbarButton] 加载位置失败:', error);
      }
    }

    // 尝试迁移旧版本位置
    const savedPositionV1 = localStorage.getItem('flomo-toolbar-button-position');
    if (savedPositionV1) {
      try {
        const position = JSON.parse(savedPositionV1);
        if (position.relativeX !== undefined && position.relativeY !== undefined) {
          // 迁移旧版本：根据X位置判断左右，Y位置转换为百分比
          const anchor = position.relativeX < 0.5 ? 'left' : 'right';
          const topPct = Math.max(0, Math.min(1, position.relativeY));

          this.applyPosition(anchor, topPct, false);
          this.savePositionV2(); // 保存为新格式
          localStorage.removeItem('flomo-toolbar-button-position'); // 清理旧数据

          console.log('[ToolbarButton] 已迁移旧版本位置');
          return;
        }
      } catch (error) {
        console.warn('[ToolbarButton] 迁移旧位置失败:', error);
      }
    }

    // 使用默认位置
    this.setDefaultPosition();
  }

  /**
   * 设置默认位置（右侧中间）
   */
  static setDefaultPosition() {
    if (!this.button) return;

    // 设置默认位置：右侧中间
    this.applyPosition('right', 0.5, false);
    console.log('[ToolbarButton] 已设置默认位置');
  }
};
