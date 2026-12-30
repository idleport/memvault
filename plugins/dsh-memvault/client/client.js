/**
 * dsh-memvault — Client 半边。
 *
 * 在左侧栏（sidebar.panellist）注册常驻「记忆」入口，并在主面板（main）
 * 注册同 key 的页面组件：点击左侧栏「记忆」后展示 Memvault 主面板。
 *
 * 文案走本地化：用 ctx.locale.bind 拿到翻译函数，用 ctx.effect 注册字典，
 * 卸载时自动清理，符合插件 UI 规范。
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-memvault',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const NS = 'dsh-memvault';

    /** 本地化字典：en 为回退，zh 为用户语言。 */
    const DICTS = {
      en: {
        label: 'Memory',
        title: 'Memvault',
        description: 'DeepSeek Harness memory plugin. Loaded.',
      },
      zh: {
        label: '记忆',
        title: 'Memvault',
        description: 'DeepSeek Harness 记忆插件，当前已加载。',
      },
    };

    /** 图标：与插件 icon.svg 一致的剪影，用 currentColor 跟随主题。 */
    function MemoryGlyph({ size = 18 }) {
      return h(
        'svg',
        { viewBox: '0 0 36 36', width: size, height: size, 'aria-hidden': true },
        h('rect', { x: 3, y: 7, width: 24, height: 22, rx: 5, fill: 'currentColor' }),
        h('circle', { cx: 15, cy: 18, r: 2.6, fill: '#ffffff' }),
        h('path', {
          d: 'M15 21.4 L15 26.2 M15 23.8 L18 25.6',
          stroke: '#ffffff',
          strokeWidth: 2,
          strokeLinecap: 'round',
          fill: 'none',
        }),
        h('rect', { x: 22, y: 13, width: 11, height: 3.2, rx: 1.6, fill: '#ffffff' }),
      );
    }

    /** 左侧栏常驻项图标，owner 为 SidebarPanelIconOwnerProps。 */
    function MemvaultPanelIcon({ size }) {
      return h(MemoryGlyph, { size });
    }

    /** Memvault 主面板，点击左侧栏「记忆」后渲染。 */
    function MemvaultPanel({ t }) {
      return h(
        'section',
        {
          'data-memvault-panel': 'true',
          style: {
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-start',
            flex: 1,
            minHeight: 0,
            height: '100%',
            overflow: 'auto',
            padding: '24px 32px',
            color: 'var(--dsw-alias-label-primary, inherit)',
          },
        },
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 } },
          h(MemoryGlyph, { size: 24 }),
          h('h1', { style: { margin: 0, fontSize: 20, fontWeight: 600, lineHeight: '28px' } }, t('title')),
        ),
        h(
          'p',
          { style: { margin: 0, fontSize: 14, lineHeight: '22px', color: 'var(--dsw-alias-label-secondary, inherit)' } },
          t('description'),
        ),
      );
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        const t = ctx.locale.bind(NS);
        const unregister = ctx.effect(() => ctx.locale.register(NS, DICTS), `${NS}: dictionaries`);

        // 左侧栏常驻「记忆」入口，id 与 main 主面板的 key 一致。
        ctx.slots.inject('sidebar.panellist', () =>
          ctx.slots.register({
            name: 'sidebar.panellist',
            id: 'memvault',
            order: 20,
            label: t('label'),
          }, MemvaultPanelIcon),
        );

        // 主面板内容：key 对应 panellist 的 id，点击左侧栏时宿主切换到此页面。
        ctx.slots.inject('main', () =>
          ctx.slots.register({
            name: 'main',
            key: 'memvault',
            locale: NS,
            inject: () => ({ t }),
          }, MemvaultPanel),
        );

        return unregister;
      },
    };
  },
});
