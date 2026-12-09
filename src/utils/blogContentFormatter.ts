/**
 * Formata o conteúdo do blog automaticamente
 * Aplica formatação de parágrafos, títulos, listas, etc.
 * Usa a mesma lógica do frontend para garantir consistência
 */
export function formatBlogContent(content: string): string {
  if (!content) return '';
  
  // Debug: verificar o conteúdo recebido
  console.log('🔍 Backend formatBlogContent chamado:');
  console.log('  - Primeiros 500 chars recebidos:', content.substring(0, 500));
  
  // Verificar se já contém HTML bem formatado ANTES de normalizar
  // Se tiver HTML bem formatado, preservar EXATAMENTE como está (não processar)
  // Verificar também tags inline como strong, em, span
  // Melhorar a regex para detectar tags de abertura e fechamento
  const hasWellFormattedHTML = /<(p|h[1-6]|ul|ol|li|blockquote|pre|code|div|section|article|span|strong|em|b|i|a|img|br)[\s>\/]|<\/(p|h[1-6]|ul|ol|li|blockquote|pre|code|div|section|article|span|strong|em|b|i|a|img|br)>/i.test(content);
  
  console.log('  - Tem HTML bem formado?', hasWellFormattedHTML);
  console.log('  - Teste regex p:', /<p[\s>\/]/i.test(content));
  console.log('  - Teste regex h1:', /<h1[\s>\/]/i.test(content));
  console.log('  - Teste regex ul:', /<ul[\s>\/]/i.test(content));
  
  if (hasWellFormattedHTML) {
    // Preservar HTML EXATAMENTE como está - não processar, não normalizar
    // Apenas remover parágrafos vazios e adicionar estilos inline se necessário
    console.log('✅ Backend: HTML bem formado detectado, preservando...');
    console.log('  - Primeiros 500 chars:', content.substring(0, 500));
    let preserved = content.replace(/<p>\s*<\/p>/g, '').trim();
    
    // Adicionar estilos inline se não tiver (garantir renderização correta)
    if (!preserved.includes('style="')) {
      preserved = addInlineStyles(preserved);
    }
    
    console.log('  - Após preservação (primeiros 500 chars):', preserved.substring(0, 500));
    return preserved;
  }
  
  console.log('⚠️ Backend: Conteúdo não tem HTML bem formado, processando...');
  
  // Se não tem HTML, normalizar quebras de linha e processar
  let formatted = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  
  // Se já contém HTML, processar e melhorar
  const hasHTML = /<[a-z][\s\S]*>/i.test(formatted);
  
  if (!hasHTML) {
    // Processar markdown/texto simples - PROCESSAR LINHA POR LINHA
    const lines = formatted.split(/\n/);
    const result: string[] = [];
    let inList = false;
    let listItems: string[] = [];
    let currentParagraph: string[] = [];
    let isFirstNonEmptyLine = true;
    
    for (let i = 0; i < lines.length; i++) {
      const originalLine = lines[i];
      const trimmedLine = originalLine.trim();
      
      // Linha vazia
      if (!trimmedLine) {
        if (inList && listItems.length > 0) {
          result.push(`<ul>${listItems.join('')}</ul>`);
          listItems = [];
          inList = false;
        }
        if (currentParagraph.length > 0) {
          result.push(`<p>${currentParagraph.join(' ')}</p>`);
          currentParagraph = [];
        }
        if (isFirstNonEmptyLine && result.length > 0) {
          isFirstNonEmptyLine = false;
        }
        continue;
      }
      
      // Detectar título principal (primeira linha sem markdown)
      if (isFirstNonEmptyLine && !/^#+\s/.test(trimmedLine) && !/^[-*+]\s/.test(trimmedLine) && !/^\d+\.\s/.test(trimmedLine)) {
        const hasEmoji = /^[🔬📊🎯📋📅📹💬📈🤖🔒💡🎓🌟🚀📚💬✅🔐📄]/.test(trimmedLine);
        const hasColon = trimmedLine.includes(':');
        const isShort = trimmedLine.length < 80;
        const looksLikeTitle = hasEmoji || (hasColon && isShort) || (isShort && trimmedLine.split(' ').length < 10);
        
        if (looksLikeTitle) {
          if (currentParagraph.length > 0) {
            result.push(`<p>${currentParagraph.join(' ')}</p>`);
            currentParagraph = [];
          }
          result.push(`<h1 class="main-title">${escapeHtml(trimmedLine)}</h1>`);
          isFirstNonEmptyLine = false;
          continue;
        }
      }
      
      if (isFirstNonEmptyLine) {
        isFirstNonEmptyLine = false;
      }
      
      // Processar títulos markdown
      if (/^###\s+(.+)$/.test(trimmedLine)) {
        if (inList && listItems.length > 0) {
          result.push(`<ul>${listItems.join('')}</ul>`);
          listItems = [];
          inList = false;
        }
        if (currentParagraph.length > 0) {
          result.push(`<p>${currentParagraph.join(' ')}</p>`);
          currentParagraph = [];
        }
        const titleContent = trimmedLine.replace(/^###\s+/, '').trim();
        result.push(`<h3>${escapeHtml(titleContent)}</h3>`);
        continue;
      }
      
      if (/^##\s+(.+)$/.test(trimmedLine)) {
        if (inList && listItems.length > 0) {
          result.push(`<ul>${listItems.join('')}</ul>`);
          listItems = [];
          inList = false;
        }
        if (currentParagraph.length > 0) {
          result.push(`<p>${currentParagraph.join(' ')}</p>`);
          currentParagraph = [];
        }
        const titleContent = trimmedLine.replace(/^##\s+/, '').trim();
        result.push(`<h2>${escapeHtml(titleContent)}</h2>`);
        continue;
      }
      
      if (/^#\s+(.+)$/.test(trimmedLine)) {
        if (inList && listItems.length > 0) {
          result.push(`<ul>${listItems.join('')}</ul>`);
          listItems = [];
          inList = false;
        }
        if (currentParagraph.length > 0) {
          result.push(`<p>${currentParagraph.join(' ')}</p>`);
          currentParagraph = [];
        }
        const titleContent = trimmedLine.replace(/^#\s+/, '').trim();
        result.push(`<h2>${escapeHtml(titleContent)}</h2>`);
        continue;
      }
      
      // Processar listas
      if (/^[-*+]\s+(.+)$/.test(trimmedLine)) {
        if (currentParagraph.length > 0) {
          result.push(`<p>${currentParagraph.join(' ')}</p>`);
          currentParagraph = [];
        }
        const listContent = trimmedLine.replace(/^[-*+]\s+/, '').trim();
        listItems.push(`<li>${escapeHtml(listContent)}</li>`);
        inList = true;
        continue;
      }
      
      if (/^\d+\.\s+(.+)$/.test(trimmedLine)) {
        if (currentParagraph.length > 0) {
          result.push(`<p>${currentParagraph.join(' ')}</p>`);
          currentParagraph = [];
        }
        const listContent = trimmedLine.replace(/^\d+\.\s+/, '').trim();
        listItems.push(`<li>${escapeHtml(listContent)}</li>`);
        inList = true;
        continue;
      }
      
      // Fechar lista se necessário
      if (inList && listItems.length > 0) {
        result.push(`<ul>${listItems.join('')}</ul>`);
        listItems = [];
        inList = false;
      }
      
      // Processar parágrafo
      let processedLine = trimmedLine;
      processedLine = processedLine.replace(/`([^`]+)`/g, '<code>$1</code>');
      processedLine = processedLine.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      currentParagraph.push(processedLine);
    }
    
    // Fechar lista e parágrafo se ainda abertos
    if (inList && listItems.length > 0) {
      result.push(`<ul>${listItems.join('')}</ul>`);
    }
    if (currentParagraph.length > 0) {
      result.push(`<p>${currentParagraph.join(' ')}</p>`);
    }
    
    formatted = result.join('');
    
    // 2. Processar listas ordenadas
    formatted = formatted.replace(/^\d+\.\s+(.+)$/gm, '<li>$1</li>');
    
    // 3. Processar listas não ordenadas
    formatted = formatted.replace(/^[-*+]\s+(.+)$/gm, '<li>$1</li>');
    
    // 4. Agrupar itens de lista consecutivos
    formatted = formatted.replace(/(<li>.*?<\/li>)(\s*<li>)/gs, (match) => {
      if (!match.includes('<ul>') && !match.includes('<ol>')) {
        return match.replace(/(<li>.*?<\/li>)(\s*<li>)/, '<ul>$1$2');
      }
      return match;
    });
    formatted = formatted.replace(/(<\/li>)(\s*)(?!<li>|<\/ul>|<\/ol>)/g, '$1</ul>$2');
    
    // 5. Processar código inline
    formatted = formatted.replace(/`([^`]+)`/g, '<code>$1</code>');
    
    // 6. Processar blocos de código
    formatted = formatted.replace(/```([\s\S]*?)```/g, '<pre><code>$1</code></pre>');
    
    // 7. Processar citações
    formatted = formatted.replace(/^>\s+(.+)$/gm, '<blockquote><p>$1</p></blockquote>');
    
    // 8. Processar parágrafos - quebrar por linhas duplas
    const paragraphs = formatted.split(/\n\n+/);
    formatted = paragraphs.map(para => {
      para = para.trim();
      if (!para) return '';
      
      // Se já é uma tag HTML, não envolver em <p>
      if (/^<(h[1-6]|ul|ol|blockquote|pre|li)/i.test(para)) {
        return para;
      }
      
      // Quebrar parágrafos muito longos (mais de 500 caracteres)
      if (para.length > 500) {
        const sentences = para.split(/([.!?]\s+)/);
        let currentPara = '';
        const brokenParas: string[] = [];
        
        sentences.forEach((sentence, i) => {
          if (i % 2 === 0) {
            currentPara += sentence;
          } else {
            currentPara += sentence;
            if (currentPara.length > 200 || i === sentences.length - 1) {
              brokenParas.push(currentPara.trim());
              currentPara = '';
            }
          }
        });
        
        if (currentPara.trim()) {
          brokenParas.push(currentPara.trim());
        }
        
        return brokenParas.map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
      }
      
      // Converter quebras simples em <br>
      para = para.replace(/\n/g, '<br>');
      
      // Envolver em parágrafo
      return `<p>${para}</p>`;
    }).join('');
  } else {
    // Conteúdo já tem HTML - normalizar e melhorar
    // NÃO converter h1.main-title para h2 - preservar título principal
    formatted = formatted.replace(/<h1(?![^>]*class="main-title")[^>]*>(.*?)<\/h1>/gi, '<h2>$1</h2>');
    formatted = formatted.replace(/<h2[^>]*>(.*?)<\/h2>/gi, '<h2>$1</h2>');
    formatted = formatted.replace(/<h3[^>]*>(.*?)<\/h3>/gi, '<h3>$1</h3>');
    formatted = formatted.replace(/<h4[^>]*>(.*?)<\/h4>/gi, '<h4>$1</h4>');
    
    // 2. Quebrar parágrafos muito longos em HTML existente
    formatted = formatted.replace(/<p>([^<]{500,})<\/p>/gi, (match, content) => {
      const sentences = content.split(/([.!?]\s+)/);
      let currentPara = '';
      const brokenParas: string[] = [];
      
      sentences.forEach((sentence: string, i: number) => {
        if (i % 2 === 0) {
          currentPara += sentence;
        } else {
          currentPara += sentence;
          if (currentPara.length > 200 || i === sentences.length - 1) {
            brokenParas.push(currentPara.trim());
            currentPara = '';
          }
        }
      });
      
      if (currentPara.trim()) {
        brokenParas.push(currentPara.trim());
      }
      
      return brokenParas.map(p => `<p>${p}</p>`).join('');
    });
    
    // 3. Garantir que código inline está formatado
    formatted = formatted.replace(/`([^`]+)`/g, '<code>$1</code>');
  }
  
  // Limpar e normalizar
  formatted = formatted
    .replace(/>\s+</g, '><') // Remover espaços entre tags
    .replace(/\s*<(\/)?(p|h[1-6]|ul|ol|li|blockquote|pre|code)>\s*/g, '<$1$2>')
    .trim();
  
  // Garantir que começa corretamente
  if (!formatted.startsWith('<')) {
    formatted = `<p>${formatted}</p>`;
  }
  
  // IMPORTANTE: Adicionar estilos inline para garantir renderização
  formatted = addInlineStyles(formatted);
  
  return formatted;
}

/**
 * Escapa HTML mas preserva emojis e caracteres especiais
 */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Adiciona estilos inline para garantir renderização correta
 * Isso resolve conflitos com Tailwind CSS e outros frameworks
 */
function addInlineStyles(html: string): string {
  // Estilos para cada tipo de elemento
  const styles = {
    h1MainTitle: 'display: block; font-size: 32px; font-weight: 700; color: #000; margin: 0 0 32px 0; line-height: 1.3;',
    h2: 'display: block; font-size: 26px; font-weight: 700; color: #000; margin: 48px 0 24px 0; line-height: 1.4;',
    h3: 'display: block; font-size: 20px; font-weight: 600; color: #000; margin: 40px 0 20px 0; line-height: 1.5;',
    p: 'display: block; font-size: 17px; color: #333; margin: 0 0 28px 0; line-height: 1.9;',
    pFirst: 'display: block; font-size: 20px; color: #000; margin: 0 0 32px 0; line-height: 1.8; font-weight: 500;',
    ul: 'display: block; margin: 28px 0; padding-left: 24px; list-style: disc;',
    ol: 'display: block; margin: 28px 0; padding-left: 24px; list-style: decimal;',
    li: 'display: list-item; font-size: 17px; color: #333; margin-bottom: 12px; line-height: 1.9;',
    blockquote: 'display: block; margin: 32px 0; padding-left: 24px; border-left: 4px solid #4A7C9F; font-style: italic; color: #555;',
    strong: 'font-weight: 700; color: #000;',
    em: 'font-style: italic;',
    code: 'background: rgba(0,119,181,0.1); padding: 2px 6px; border-radius: 4px; font-family: monospace; font-size: 15px;'
  };
  
  let result = html;
  
  // Adicionar estilos inline a cada tipo de elemento
  // H1 com class main-title
  result = result.replace(/<h1\s+class="main-title">/gi, `<h1 class="main-title" style="${styles.h1MainTitle}">`);
  result = result.replace(/<h1>/gi, `<h1 style="${styles.h1MainTitle}">`);
  
  // H2
  result = result.replace(/<h2>/gi, `<h2 style="${styles.h2}">`);
  result = result.replace(/<h2\s+([^>]*)>/gi, `<h2 style="${styles.h2}" $1>`);
  
  // H3
  result = result.replace(/<h3>/gi, `<h3 style="${styles.h3}">`);
  result = result.replace(/<h3\s+([^>]*)>/gi, `<h3 style="${styles.h3}" $1>`);
  
  // Parágrafos - o primeiro tem estilo diferente
  const pMatches = result.match(/<p>/gi) || [];
  if (pMatches.length > 0) {
    // Substituir o primeiro <p>
    result = result.replace(/<p>/, `<p style="${styles.pFirst}">`);
    // Substituir os demais <p>
    result = result.replace(/<p>/gi, `<p style="${styles.p}">`);
  }
  
  // UL
  result = result.replace(/<ul>/gi, `<ul style="${styles.ul}">`);
  
  // OL
  result = result.replace(/<ol>/gi, `<ol style="${styles.ol}">`);
  
  // LI
  result = result.replace(/<li>/gi, `<li style="${styles.li}">`);
  
  // Blockquote
  result = result.replace(/<blockquote>/gi, `<blockquote style="${styles.blockquote}">`);
  
  // Strong/B
  result = result.replace(/<strong>/gi, `<strong style="${styles.strong}">`);
  result = result.replace(/<b>/gi, `<b style="${styles.strong}">`);
  
  // Em/I
  result = result.replace(/<em>/gi, `<em style="${styles.em}">`);
  result = result.replace(/<i>/gi, `<i style="${styles.em}">`);
  
  // Code
  result = result.replace(/<code>/gi, `<code style="${styles.code}">`);
  
  return result;
}
