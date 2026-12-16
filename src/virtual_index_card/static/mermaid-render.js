/* Render fenced ```mermaid blocks locally in card previews and review pages. */
(() => {
  const selector =
    '.markdown-content pre > code.language-mermaid, .card-rich-content pre > code.language-mermaid';
  if (!document.querySelector(selector)) return;

  function renderDiagrams() {
    const codeBlocks = document.querySelectorAll(selector);
    const diagrams = [];

    codeBlocks.forEach((code) => {
      const pre = code.closest('pre');
      if (!pre) return;

      const diagram = document.createElement('div');
      diagram.className = 'mermaid mermaid-diagram';
      diagram.setAttribute('role', 'img');
      diagram.setAttribute('aria-label', 'Mermaid diagram');
      diagram.textContent = code.textContent || '';
      pre.replaceWith(diagram);
      diagrams.push(diagram);
    });

    if (!diagrams.length || !window.mermaid) return;

    window.mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      look: 'neo',
      theme: 'base',
      htmlLabels: false,
      themeVariables: {
        background: 'transparent',
        primaryColor: '#dbeafe',
        primaryBorderColor: '#93c5fd',
        primaryTextColor: '#1e293b',
        secondaryColor: '#d1fae5',
        secondaryBorderColor: '#6ee7b7',
        secondaryTextColor: '#1e293b',
        tertiaryColor: '#ede9fe',
        tertiaryBorderColor: '#c4b5fd',
        tertiaryTextColor: '#1e293b',
        lineColor: '#475569',
        edgeLabelBackground: '#f8fafc',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      },
      flowchart: { curve: 'basis', padding: 15, htmlLabels: false },
    });

    function fitDiagramCards() {
      const cards = new Set(diagrams.map((diagram) => diagram.closest('.card')).filter(Boolean));
      cards.forEach((card) => {
        const button = card.querySelector('.flip-button');
        if (!button) return;
        button.style.height = '';
        const minimumHeight = button.getBoundingClientRect().height;
        const contentHeight = Math.max(
          ...Array.from(card.querySelectorAll('.card-face'), (face) => face.scrollHeight)
        );
        button.style.height = `${Math.ceil(Math.max(minimumHeight, contentHeight + 4))}px`;
      });
    }

    window.mermaid.run({ nodes: diagrams }).then(() => {
      fitDiagramCards();
      let resizeTimer;
      window.addEventListener('resize', () => {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(fitDiagramCards, 120);
      });
    }).catch((error) => {
      // Mermaid leaves source text visible when a diagram is invalid. Keep the page usable.
      console.warn('Could not render a Mermaid card diagram.', error);
    });
  }

  if (window.mermaid) {
    renderDiagrams();
    return;
  }

  const rendererScript = document.currentScript;
  const mermaidScript = document.createElement('script');
  mermaidScript.src =
    rendererScript?.dataset.mermaidSrc || '/static/mermaid.min.js?v=12.4.1';
  mermaidScript.onload = renderDiagrams;
  mermaidScript.onerror = () => {
    console.warn('Mermaid could not be loaded; showing the source code instead.');
  };
  document.head.append(mermaidScript);
})();
