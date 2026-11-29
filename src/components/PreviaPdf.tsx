import { ChevronLeft, ChevronRight, LoaderCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { Botao } from '@/components/ui/Botao';
import { mensagemDoErro } from '@/lib/api';

export function PreviaPdf({ arquivo }: { arquivo: Blob }) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [pagina, setPagina] = useState(1);
  const [largura, setLargura] = useState(800);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const area = useRef<HTMLDivElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!area.current) return;
    const observador = new ResizeObserver(([entrada]) => setLargura(Math.max(200, entrada.contentRect.width - 24)));
    observador.observe(area.current);
    return () => observador.disconnect();
  }, []);

  useEffect(() => {
    let ativa = true;
    let destruir: (() => void) | undefined;
    async function abrir() {
      try {
        const [leitor, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
        if (!ativa) return;
        leitor.GlobalWorkerOptions.workerSrc = worker.default;
        const dados = new Uint8Array(await arquivo.arrayBuffer());
        if (!ativa) return;
        const tarefa = leitor.getDocument({ data: dados });
        destruir = () => { void tarefa.destroy(); };
        const documento = await tarefa.promise;
        if (ativa) setPdf(documento);
      } catch (e) {
        if (ativa) {
          setCarregando(false);
          setErro(e instanceof Error && e.name === 'PasswordException' ? 'Este PDF é protegido por senha. Baixe o original para abri-lo.' : `Não foi possível abrir o PDF. ${mensagemDoErro(e)}`);
        }
      }
    }
    void abrir();
    return () => { ativa = false; destruir?.(); };
  }, [arquivo]);

  useEffect(() => {
    if (!pdf) return;
    let ativa = true;
    let tarefa: RenderTask | undefined;
    setCarregando(true);
    setErro('');
    async function desenhar() {
      try {
        const folha = await pdf!.getPage(pagina);
        const canvas = tela.current;
        if (!ativa || !canvas) return;
        const base = folha.getViewport({ scale: 1 });
        const viewport = folha.getViewport({ scale: Math.min(largura, 1100) / base.width });
        const resolucao = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.ceil(viewport.width * resolucao);
        canvas.height = Math.ceil(viewport.height * resolucao);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        tarefa = folha.render({ canvas, viewport, transform: [resolucao, 0, 0, resolucao, 0, 0] });
        await tarefa.promise;
        if (ativa) setCarregando(false);
      } catch (e) {
        if (ativa) { setErro(`Não foi possível exibir esta página. ${mensagemDoErro(e)}`); setCarregando(false); }
      }
    }
    void desenhar();
    return () => { ativa = false; tarefa?.cancel(); };
  }, [pdf, pagina, largura]);

  return <div>
    <div className="mb-3 flex items-center justify-center gap-3">
      <Botao variante="secundario" tamanho="sm" aria-label="Página anterior" disabled={!pdf || pagina <= 1 || carregando} onClick={() => setPagina((n) => n - 1)}><ChevronLeft className="size-4" /></Botao>
      <span className="text-[14px] text-muted" aria-live="polite">Página {pagina} de {pdf?.numPages ?? '…'}</span>
      <Botao variante="secundario" tamanho="sm" aria-label="Próxima página" disabled={!pdf || pagina >= pdf.numPages || carregando} onClick={() => setPagina((n) => n + 1)}><ChevronRight className="size-4" /></Botao>
    </div>
    {erro && <p role="alert" className="mb-3 rounded-lg bg-danger-soft p-4 text-danger">{erro}</p>}
    <div ref={area} className="relative max-h-[60vh] min-h-64 overflow-auto rounded-lg border border-line bg-page p-3">
      {carregando && <p role="status" className="absolute inset-x-0 top-6 flex items-center justify-center gap-2 text-muted"><LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden />Carregando página…</p>}
      <canvas ref={tela} role="img" aria-label={`Página ${pagina} do documento PDF`} className={`mx-auto bg-white shadow-sm ${carregando || erro ? 'invisible' : ''}`} />
    </div>
  </div>;
}
