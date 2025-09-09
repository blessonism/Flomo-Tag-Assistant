/**
 * 用户引导教程组件
 * 帮助用户了解如何使用选择功能
 */
class TutorialGuide {
  constructor() {
    this.isVisible = false;
    this.currentStep = 0;
    this.steps = [
      {
        title: '🎯 笔记选择功能',
        content: '您可以通过多种方式选择笔记进行批量操作',
        target: null,
        position: 'center'
      },
      {
        title: '🖱️ 方式一：双击选择',
        content: '双击任意笔记卡片即可选择，这是最简单的方式',
        target: '.memo, .memo-item, [data-slug]',
        position: 'bottom'
      },
      {
        title: '⌨️ 方式二：快捷键',
        content: '按住 Ctrl 键并右键点击笔记可以选择',
        target: '.memo, .memo-item, [data-slug]',
        position: 'bottom'
      },
      {
        title: '✨ 选中效果',
        content: '选中的笔记会显示绿色光晕，表示已被选择',
        target: null,
        position: 'center'
      },
      {
        title: '🔧 批量操作',
        content: '选择多个笔记后，可以进行批量标签管理等操作',
        target: '.flomo-section',
        position: 'top'
      }
    ];
  }

  /**
   * 显示教程
   */
  show() {
    if (this.isVisible) return;
    
    this.isVisible = true;
    this.currentStep = 0;
    this.createTutorialOverlay();
    this.showStep(0);
  }

  /**
   * 隐藏教程
   */
  hide() {
    this.isVisible = false;
    const overlay = document.getElementById('flomo-tutorial-overlay');
    if (overlay) {
      overlay.remove();
    }
  }

  /**
   * 创建教程遮罩层
   */
  createTutorialOverlay() {
    const overlay = document.createElement('div');
    overlay.id = 'flomo-tutorial-overlay';
    overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.7);
      z-index: 10000;
      display: flex;
      align-items: center;
      justify-content: center;
      backdrop-filter: blur(4px);
    `;

    const modal = document.createElement('div');
    modal.id = 'flomo-tutorial-modal';
    modal.style.cssText = `
      background: white;
      border-radius: 16px;
      padding: 32px;
      max-width: 500px;
      width: 90%;
      box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3);
      position: relative;
      animation: tutorialFadeIn 0.3s ease-out;
    `;

    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    // 添加动画样式
    const style = document.createElement('style');
    style.textContent = `
      @keyframes tutorialFadeIn {
        from { opacity: 0; transform: scale(0.9); }
        to { opacity: 1; transform: scale(1); }
      }
      
      .tutorial-highlight {
        box-shadow: 0 0 30px rgba(48, 207, 121, 0.4) !important;
        position: relative !important;
        z-index: 10001 !important;
      }
    `;
    document.head.appendChild(style);
  }

  /**
   * 显示指定步骤
   */
  showStep(stepIndex) {
    const step = this.steps[stepIndex];
    const modal = document.getElementById('flomo-tutorial-modal');
    if (!modal) return;

    // 清除之前的高亮
    document.querySelectorAll('.tutorial-highlight').forEach(el => {
      el.classList.remove('tutorial-highlight');
    });

    // 高亮目标元素
    if (step.target) {
      const target = document.querySelector(step.target);
      if (target) {
        target.classList.add('tutorial-highlight');
      }
    }

    modal.innerHTML = `
      <div style="text-align: center;">
        <h2 style="font-size: 24px; font-weight: 700; color: #1a1a1a; margin-bottom: 16px;">
          ${step.title}
        </h2>
        <p style="font-size: 16px; color: #64748b; line-height: 1.6; margin-bottom: 24px;">
          ${step.content}
        </p>
        
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <div style="font-size: 14px; color: #94a3b8;">
            ${stepIndex + 1} / ${this.steps.length}
          </div>
          
          <div style="display: flex; gap: 12px;">
            ${stepIndex > 0 ? `
              <button onclick="window.FlomoTutorial.previousStep()" 
                      style="padding: 8px 16px; border: 1px solid #e5e7eb; background: white; 
                             border-radius: 8px; cursor: pointer; color: #64748b;">
                上一步
              </button>
            ` : ''}
            
            ${stepIndex < this.steps.length - 1 ? `
              <button onclick="window.FlomoTutorial.nextStep()" 
                      style="padding: 8px 16px; border: none; background: var(--accent); 
                             color: white; border-radius: 8px; cursor: pointer;">
                下一步
              </button>
            ` : `
              <button onclick="window.FlomoTutorial.hide()" 
                      style="padding: 8px 16px; border: none; background: var(--accent); 
                             color: white; border-radius: 8px; cursor: pointer;">
                开始使用
              </button>
            `}
            
            <button onclick="window.FlomoTutorial.hide()" 
                    style="padding: 8px 16px; border: 1px solid #e5e7eb; background: white; 
                           border-radius: 8px; cursor: pointer; color: #64748b;">
              跳过
            </button>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * 下一步
   */
  nextStep() {
    if (this.currentStep < this.steps.length - 1) {
      this.currentStep++;
      this.showStep(this.currentStep);
    }
  }

  /**
   * 上一步
   */
  previousStep() {
    if (this.currentStep > 0) {
      this.currentStep--;
      this.showStep(this.currentStep);
    }
  }

  /**
   * 检查是否应该显示教程
   */
  static shouldShowTutorial() {
    const hasShown = localStorage.getItem('flomo-tutorial-shown');
    return !hasShown;
  }

  /**
   * 标记教程已显示
   */
  static markTutorialShown() {
    localStorage.setItem('flomo-tutorial-shown', 'true');
  }

  /**
   * 重置教程状态（用于测试）
   */
  static resetTutorial() {
    localStorage.removeItem('flomo-tutorial-shown');
  }
}

// 全局实例
window.FlomoTutorial = new TutorialGuide();

export default TutorialGuide;
