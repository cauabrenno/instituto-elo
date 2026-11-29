import { Download, LoaderCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PreviaPdf } from '@/components/PreviaPdf';
import { Botao } from '@/components/ui/Botao';
import { Janela } from '@/components/ui/Janela';
import { baixarDaApi, mensagemDoErro } from '@/lib/api';
import { baixarBlob } from '@/lib/arquivos';
import { formatarTamanho } from '@/lib/formatacao';
import type { Documento } from '@/types';

interface Planilha { nome: string; linhas: string[][]; total: number }

type Previa = { tipo: 'PDF'; arquivo: Blob } | { tipo: 'DOCX'; html: string } | { tipo: 'XLSX'; planilhas: Planilha[] };

/** Os arquivos são lidos pela API autenticada e renderizados no próprio navegador. */
export function VisualizadorDocumento({ documento, aoFechar }: { documento: Documento; aoFechar: () => void }) {
  const [previa, setPrevia] = useState<Previa | null>(null);
  const [erro, setErro] = useState('');
  const [tentativa, setTentativa] = useState(0);
  const [baixando, setBaixando] = useState(false);

  useEffect(() => {
    let ativa = true;
    setPrevia(null);
    setErro('');
    async function carregar() {
      try {
        if (!documento.temArquivo) throw new Error('Este documento não tem arquivo anexado.');
        const arquivo = await baixarDaApi(`/documentos/${documento.id}/arquivo`);
        if (!ativa) return;
        let resultado: Previa;
        if (documento.tipo === 'PDF') {
          resultado = { tipo: 'PDF', arquivo };
        } else if (documento.tipo === 'DOCX') {
          const [{ convertToHtml }, { default: DOMPurify }] = await Promise.all([import('mammoth'), import('dompurify')]);
          const convertido = await convertToHtml({ arrayBuffer: await arquivo.arrayBuffer() });
          // Conteúdo enviado por usuários: sem scripts, links ativos ou imagens externas.
          resultado = { tipo: 'DOCX', html: DOMPurify.sanitize(convertido.value, {
            ALLOWED_TAGS: ['p', 'br', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'em', 'u', 's', 'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'blockquote', 'sup', 'sub', 'hr'],
            ALLOWED_ATTR: ['colspan', 'rowspan'],
          }) };
        } else {
          const { default: lerPlanilhas } = await import('read-excel-file/browser');
          const planilhas = await lerPlanilhas(arquivo);
          resultado = { tipo: 'XLSX', planilhas: planilhas.map((p) => ({
            nome: p.sheet, total: p.data.length,
            linhas: p.data.slice(0, 500).map((linha) => linha.slice(0, 50).map((celula) => celula instanceof Date ? celula.toLocaleDateString('pt-BR') : String(celula ?? ''))),
          })) };
        }
        if (ativa) setPrevia(resultado);
      } catch (e) {
        if (ativa) setErro(mensagemDoErro(e));
      }
    }
    void carregar();
    return () => { ativa = false; };
  }, [documento.id, documento.tipo, documento.temArquivo, tentativa]);

  const baixar = async () => {
    setBaixando(true);
    try { baixarBlob(await baixarDaApi(`/documentos/${documento.id}/arquivo`), `${documento.nome}.${documento.tipo.toLowerCase()}`); }
    catch (e) { setErro(mensagemDoErro(e)); }
    finally { setBaixando(false); }
  };

  return <Janela aberta aoMudar={(aberta) => !aberta && aoFechar()} titulo={documento.nome}
    descricao={`${documento.tipo} · ${formatarTamanho(documento.tamanho)} · ${documento.vinculo.rotulo}`}
    largura="xl" rodape={<><Botao variante="secundario" onClick={aoFechar}>Fechar</Botao><Botao icone={Download} disabled={baixando || !documento.temArquivo} onClick={baixar}>{baixando ? 'Baixando…' : 'Baixar original'}</Botao></>}>
    {erro ? <div role="alert" className="rounded-lg bg-danger-soft p-5 text-danger"><p>{erro}</p><Botao className="mt-3" variante="secundario" onClick={() => setTentativa((n) => n + 1)}>Tentar novamente</Botao></div> : !previa ? <Carregando /> : <>
      {previa.tipo === 'PDF' && <PreviaPdf arquivo={previa.arquivo} />}
      {previa.tipo === 'DOCX' && <><p className="mb-3 text-[13px] text-muted">Prévia do conteúdo. A formatação pode variar em relação ao original.</p><article className="documento-word max-h-[60vh] overflow-auto rounded-lg border border-line bg-white p-5 sm:p-8" dangerouslySetInnerHTML={{ __html: previa.html || '<p>Este documento não contém texto para exibir.</p>' }} /></>}
      {previa.tipo === 'XLSX' && <PreviaPlanilha planilhas={previa.planilhas} />}
    </>}
  </Janela>;
}

function Carregando() {
  return <div role="status" className="flex h-64 items-center justify-center gap-2 text-muted"><LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden />Carregando documento…</div>;
}

function PreviaPlanilha({ planilhas }: { planilhas: Planilha[] }) {
  const [aba, setAba] = useState(planilhas[0]?.nome ?? '');
  const planilha = planilhas.find((p) => p.nome === aba);
  const dados = planilha?.linhas ?? [];
  const total = planilha?.total ?? 0;
  const colunas = Math.max(0, ...(dados?.map((linha) => linha.length) ?? []));
  return <div>
    <label className="mb-3 flex items-center gap-3 text-[14px] font-medium">Planilha
      <select value={aba} onChange={(e) => setAba(e.target.value)} className="max-w-[70%] rounded-md border border-line bg-white px-3 py-2">{planilhas.map((p) => <option key={p.nome}>{p.nome}</option>)}</select>
    </label>
    <p className="mb-3 text-[13px] text-muted">Prévia dos valores salvos no arquivo, até 500 linhas e 50 colunas. A formatação pode variar.</p>
    {dados.length === 0 ? <p className="py-8 text-center text-muted">Esta planilha está vazia.</p> : <>
      <div className="max-h-[55vh] overflow-auto rounded-lg border border-line"><table className="w-full border-collapse text-left text-[13px]">
        <caption className="sr-only">Conteúdo da planilha {aba}</caption>
        <thead className="sticky top-0 bg-subtle"><tr><th className="border-b border-r border-line px-3 py-2" scope="col">Linha</th>{Array.from({ length: colunas }, (_, i) => <th key={i} scope="col" className="min-w-32 border-b border-r border-line px-3 py-2 font-medium">{nomeColuna(i)}</th>)}</tr></thead>
        <tbody>{dados.map((linha, i) => <tr key={i} className="even:bg-subtle/60"><th scope="row" className="border-r border-b border-line px-3 py-2 font-normal text-muted">{i + 1}</th>{Array.from({ length: colunas }, (_, j) => <td key={j} className="max-w-96 border-r border-b border-line px-3 py-2 whitespace-pre-wrap">{linha[j] ?? ''}</td>)}</tr>)}</tbody>
      </table></div>
      <p className="mt-2 text-[12px] text-muted">{Math.min(total, 500)} de {total} linhas</p>
    </>}
  </div>;
}

function nomeColuna(indice: number): string {
  let nome = '';
  for (let n = indice + 1; n > 0; n = Math.floor((n - 1) / 26)) nome = String.fromCharCode(65 + (n - 1) % 26) + nome;
  return nome;
}
