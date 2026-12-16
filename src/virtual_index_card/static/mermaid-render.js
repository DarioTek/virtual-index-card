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
      theme: 'neutral',
      htmlLabels: false,
      flowchart: { htmlLabels: false },
    });

    window.mermaid.run({ nodes: diagrams }).catch((error) => {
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
