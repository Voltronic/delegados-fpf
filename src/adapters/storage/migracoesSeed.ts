import { db } from './db'
import type { ItemVerificacao, PeriodoTempo } from '@/domain/desporto'
import { atribuirIdsBullets } from '@/domain/guiao'
import bojSeed from '../../../seed/boletim-organizacao-jogo.json'
import roSeed from '../../../seed/relatorio-ocorrencias.json'

interface MigracaoSeed {
  id: string
  aplicar: () => Promise<void>
}

/**
 * A semeadura por linha (`importarLinhasEmFalta`, em `seedImport.ts`) só acrescenta linhas com
 * `id` novo — nunca altera uma linha já existente, para nunca sobrescrever em silêncio uma edição
 * já feita pelo utilizador (regra 7 do `CLAUDE.md`). Quando uma alteração de seed precisa mesmo de
 * mudar algo DENTRO de uma linha que já existe em dispositivos usados antes (ex.: um bullet novo
 * dentro do guião de futebol, já semeado desde a primeira versão), a única forma segura é uma
 * migração explícita e testada — ao estilo do `versaoEsquema` dos jogos — que corre no máximo uma
 * vez por dispositivo. Cada migração tem de ser idempotente (verificar se o alvo já tem a alteração
 * antes de a aplicar) e tolerante a o alvo já não existir (ex.: o utilizador apagou/editou o bullet
 * entretanto) — nunca deve rebentar o arranque da app.
 *
 * Lista nunca se apaga, só cresce — histórico de todas as migrações já feitas, mesmo as antigas.
 */
const MIGRACOES: MigracaoSeed[] = [
  {
    // Ponto 103 do ESTADO.md: condição "Protocolo multibolas" muda o texto de um bullet do guião
    // de futebol e a etiqueta de uma verificação — ambas dentro de linhas (guiao-futebol, futebol)
    // que já existiam em qualquer dispositivo usado antes desta versão.
    id: '2026-08-07-protocolo-multibolas',
    aplicar: async () => {
      const guiaoFutebol = await db.guioes.get('guiao-futebol')
      const slide = guiaoFutebol?.slides.find((s) => s.tema === 'Diretor de Campo')
      const bullet = slide?.bullets.find((b) => b.texto === 'Relembrar comportamento linear')
      if (guiaoFutebol && bullet && !bullet.textoAlternativo) {
        bullet.textoAlternativo = {
          condicao: { id: 'protocolo-multibolas', quando: 'sim' },
          texto: 'Protocolo multibolas',
          descricao: 'Relembrar o procedimento',
        }
        await db.guioes.update('guiao-futebol', { slides: guiaoFutebol.slides })
      }

      const futebol = await db.desportos.get('futebol')
      const item = futebol?.catalogoVerificacoes.find((i) => i.id === 'apanha-bolas')
      if (futebol && item && !item.etiquetaAlternativa) {
        item.etiquetaAlternativa = {
          condicao: { id: 'protocolo-multibolas', quando: 'sim' },
          etiqueta: 'Equipa de apanha-bolas presente e com coletes (protocolo multibolas)',
        }
        await db.desportos.update('futebol', { catalogoVerificacoes: futebol.catalogoVerificacoes })
      }
    },
  },
  {
    // A migração anterior só corrige `db.guioes` (o molde) — um jogo já criado tem a sua própria
    // cópia congelada (`Jogo.guiaoCongelado`, "editar o guião original nunca altera jogos
    // passados"), por isso não apanhava a correção mesmo depois da migração acima correr. Aqui é
    // seguro tocar em jogos já criados só porque `textoAlternativo` é um campo completamente novo —
    // nenhum jogo alguma vez teve forma de o editar, por isso não há edição nenhuma a arriscar
    // sobrescrever (confirmado com o utilizador antes de escrever isto, exceção à regra geral).
    id: '2026-08-07-protocolo-multibolas-jogos-existentes',
    aplicar: async () => {
      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        const slide = jogo.guiaoCongelado.slides.find((s) => s.tema === 'Diretor de Campo')
        const bullet = slide?.bullets.find((b) => b.texto === 'Relembrar comportamento linear')
        if (!bullet || bullet.textoAlternativo) continue
        bullet.textoAlternativo = {
          condicao: { id: 'protocolo-multibolas', quando: 'sim' },
          texto: 'Protocolo multibolas',
          descricao: 'Relembrar o procedimento',
        }
        await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
      }
    },
  },
  {
    // Ponto 106: 2 verificações novas, só na Liga 3 Placard, logo a seguir ao VAR — dentro da
    // linha "futebol" de `catalogoVerificacoes`, já existente em qualquer dispositivo usado antes.
    // Ao contrário do bullet do ponto anterior, `catalogoVerificacoes` é lido sempre ao vivo de
    // `db.desportos` (nunca congelado por jogo — confirmado em `pendentes.ts`/`ChecklistVerificacoes.tsx`
    // antes de escrever isto), por isso só esta linha chega a corrigir qualquer jogo, novo ou já
    // criado, sem precisar de tocar em `db.jogos`.
    id: '2026-08-07-peanha-bandeirolas',
    aplicar: async () => {
      const futebol = await db.desportos.get('futebol')
      if (!futebol) return

      const jaTem = (id: string) => futebol.catalogoVerificacoes.some((i) => i.id === id)
      const novos: ItemVerificacao[] = []
      if (!jaTem('peanha')) novos.push({ id: 'peanha', etiqueta: 'Existência de peanha', competicoes: ['liga-3-placard'] })
      if (!jaTem('bandeirolas-competicao')) {
        novos.push({ id: 'bandeirolas-competicao', etiqueta: 'Existência das bandeirolas da competição', competicoes: ['liga-3-placard'] })
      }
      if (novos.length === 0) return

      // Inseridos logo a seguir ao VAR, tal como no seed — não só acrescentados ao fim da lista.
      const indiceVar = futebol.catalogoVerificacoes.findIndex((i) => i.id === 'verificacao-var')
      const posicao = indiceVar === -1 ? futebol.catalogoVerificacoes.length : indiceVar + 1
      const catalogoAtualizado = [
        ...futebol.catalogoVerificacoes.slice(0, posicao),
        ...novos,
        ...futebol.catalogoVerificacoes.slice(posicao),
      ]
      await db.desportos.update('futebol', { catalogoVerificacoes: catalogoAtualizado })
    },
  },
  {
    // Nova verificação, só quando o jogo tem transmissão televisiva — condição nova
    // ("transmissao-televisiva") chega sozinha a `condicoes.json` (semeadura por linha, id novo),
    // mas o item dentro de `catalogoVerificacoes` precisa da mesma migração explícita dos pontos
    // anteriores. Inserido logo a seguir a "Existência das bandeirolas da competição", tal como no seed.
    id: '2026-08-07-porta-redes',
    aplicar: async () => {
      const futebol = await db.desportos.get('futebol')
      if (!futebol) return
      if (futebol.catalogoVerificacoes.some((i) => i.id === 'porta-redes')) return

      const novoItem: ItemVerificacao = {
        id: 'porta-redes',
        etiqueta: 'Portiredes presentes e bem colocados',
        condicao: { id: 'transmissao-televisiva', quando: 'sim' },
      }
      const indiceBandeirolas = futebol.catalogoVerificacoes.findIndex((i) => i.id === 'bandeirolas-competicao')
      const posicao = indiceBandeirolas === -1 ? futebol.catalogoVerificacoes.length : indiceBandeirolas + 1
      const catalogoAtualizado = [
        ...futebol.catalogoVerificacoes.slice(0, posicao),
        novoItem,
        ...futebol.catalogoVerificacoes.slice(posicao),
      ]
      await db.desportos.update('futebol', { catalogoVerificacoes: catalogoAtualizado })
    },
  },
  {
    // Correção de nome: "Porta-redes" não é o termo certo, é mesmo "Portiredes" — a migração
    // anterior já pode ter corrido nalgum dispositivo com o texto errado antes desta correção.
    id: '2026-08-08-portiredes-etiqueta',
    aplicar: async () => {
      const futebol = await db.desportos.get('futebol')
      const item = futebol?.catalogoVerificacoes.find((i) => i.id === 'porta-redes')
      if (!futebol || !item || item.etiqueta === 'Portiredes presentes e bem colocados') return
      item.etiqueta = 'Portiredes presentes e bem colocados'
      await db.desportos.update('futebol', { catalogoVerificacoes: futebol.catalogoVerificacoes })
    },
  },
  {
    // Novo bullet, só quando o jogo tem VAR, logo a seguir ao de combinar o processo de flash
    // interview — dentro do slide "Diretor de Comunicação" do guião de futebol, já existente em
    // qualquer dispositivo usado antes desta versão. Bullet completamente novo, nenhum jogo alguma
    // vez teve forma de o editar — seguro corrigir também `db.jogos` (guião congelado por jogo),
    // mesmo padrão e mesma justificação do ponto 105.
    id: '2026-08-08-testar-var',
    aplicar: async () => {
      const jaTemBullet = (bullets: { texto: string }[]) => bullets.some((b) => b.texto === 'Levar o árbitro a testar o VAR')
      const novoBullet = { texto: 'Levar o árbitro a testar o VAR', condicao: { id: 'var', quando: 'sim' as const } }

      const guiaoFutebol = await db.guioes.get('guiao-futebol')
      const slideMolde = guiaoFutebol?.slides.find((s) => s.tema === 'Diretor de Comunicação')
      if (guiaoFutebol && slideMolde && !jaTemBullet(slideMolde.bullets)) {
        slideMolde.bullets.push(novoBullet)
        await db.guioes.update('guiao-futebol', { slides: guiaoFutebol.slides })
      }

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        const slide = jogo.guiaoCongelado.slides.find((s) => s.tema === 'Diretor de Comunicação')
        if (!slide || jaTemBullet(slide.bullets)) continue
        slide.bullets.push(novoBullet)
        await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
      }
    },
  },
  {
    // Troca de lema ("Marcamos o Amanhã" → "Elevamos o Futebol", texto e descrição novos) e
    // reordenação de bullets no slide "Apresentações e abertura" do guião de futebol. Ao contrário
    // do ponto anterior, isto é uma edição de conteúdo de bullets já existentes (não um bullet
    // novo) — por isso, ao contrário do ponto 105/anterior, só corrige `db.guioes` (o molde), nunca
    // `db.jogos`: "editar o guião original nunca altera jogos passados" (CLAUDE.md). Jogos já
    // criados mantêm o lema e a ordem com que foram preparados.
    id: '2026-08-08-lema-elevamos-futebol',
    aplicar: async () => {
      const guiaoFutebol = await db.guioes.get('guiao-futebol')
      const slide = guiaoFutebol?.slides.find((s) => s.tema === 'Apresentações e abertura')
      if (!guiaoFutebol || !slide) return

      const novoTexto = 'Relembrar o lema "Elevamos o Futebol"'
      const b1 = slide.bullets.find((b) => b.texto === 'Apresentar-me e boas-vindas em nome da FPF')
      const b2 = slide.bullets.find((b) => b.texto === 'Fazer referência a alguma presença')
      const b3 = slide.bullets.find((b) => b.texto === 'Apresentar equipa de arbitragem e mencionar associação')
      const b4 = slide.bullets.find((b) => b.texto === 'Relembrar o lema "Marcamos o Amanhã"' || b.texto === novoTexto)
      const b5 = slide.bullets.find((b) => b.texto === 'Identificar jogo e breve curiosidade')
      const b6 = slide.bullets.find((b) => b.texto === 'Agradecer receção, hospitalidade e agilidade')
      const b7 = slide.bullets.find(
        (b) => b.texto === 'Relembrar que existem procedimentos de violência, racismo, xenofobia e discriminação',
      )
      if (!b1 || !b2 || !b3 || !b4 || !b5 || !b6 || !b7 || b4.texto === novoTexto) return

      b4.texto = novoTexto
      b4.descricao =
        'Objetivo: promover respeito e reforçar os valores de ética e integridade. Todos da organização temos um papel fundamental. Apelo: ao compromisso e fairplay no cumprimento das vossas funções para valorizarmos Futebol, Futsal e Futebol Praia'
      slide.bullets = [b1, b4, b5, b2, b3, b6, b7]
      await db.guioes.update('guiao-futebol', { slides: guiaoFutebol.slides })
    },
  },
  {
    // Disclaimer no slide "Emergência Médica" (edição de um campo já existente, `pessoa.descricao`
    // — nunca antes desenhado no ecrã, agora ligado em `EcraReuniao`/`ModoApresentacao`) e três
    // alterações no slide "Diretor de Campo": descrição nova no bullet "N.º de apanha-bolas" (edição
    // de bullet existente), descrição nova no bullet "Iluminação" (idem), e um bullet completamente
    // novo "Questionar se VAR operacional" (só quando "Jogo com VAR" é sim). Tal como no ponto 128,
    // as edições de conteúdo já existente (pessoa.descricao, os dois bullets com descrição nova) só
    // corrigem `db.guioes` (o molde) — nunca `db.jogos`, "editar o guião original nunca altera jogos
    // passados". Já o bullet novo do VAR segue o padrão do ponto 127: seguro corrigir também
    // `db.jogos` (guião congelado por jogo), por ser um bullet que nenhum jogo alguma vez teve forma
    // de editar.
    id: '2026-08-08-diretor-campo-emergencia-medica',
    aplicar: async () => {
      const guiaoFutebol = await db.guioes.get('guiao-futebol')
      if (!guiaoFutebol) return

      const slideEmergencia = guiaoFutebol.slides.find((s) => s.tema === 'Emergência Médica')
      const novoDisclaimer = 'Não estando presente, mencionar que reunirei à sua chegada'
      if (slideEmergencia?.pessoa && slideEmergencia.pessoa.descricao !== novoDisclaimer) {
        slideEmergencia.pessoa.descricao = novoDisclaimer
      }

      const slideDiretorCampo = guiaoFutebol.slides.find((s) => s.tema === 'Diretor de Campo')
      const bulletApanhaBolas = slideDiretorCampo?.bullets.find((b) => b.texto === 'N.º de apanha-bolas')
      if (bulletApanhaBolas && !bulletApanhaBolas.descricao) {
        bulletApanhaBolas.descricao = 'Relembrar procedimento reposição multi bolas se for adotado'
      }

      const bulletIluminacao = slideDiretorCampo?.bullets.find((b) => b.texto === 'Iluminação')
      if (bulletIluminacao && !bulletIluminacao.descricao) {
        bulletIluminacao.descricao = 'Está operacional? Quando liga?'
      }

      const jaTemBulletVar = (bullets: { texto: string }[]) => bullets.some((b) => b.texto === 'Questionar se VAR operacional')
      const novoBulletVar = { texto: 'Questionar se VAR operacional', condicao: { id: 'var', quando: 'sim' as const } }
      if (slideDiretorCampo && !jaTemBulletVar(slideDiretorCampo.bullets)) {
        slideDiretorCampo.bullets.push(novoBulletVar)
      }

      await db.guioes.update('guiao-futebol', { slides: guiaoFutebol.slides })

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        const slide = jogo.guiaoCongelado.slides.find((s) => s.tema === 'Diretor de Campo')
        if (!slide || jaTemBulletVar(slide.bullets)) continue
        slide.bullets.push(novoBulletVar)
        await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
      }
    },
  },
  {
    // Os dois pontos anteriores (troca de lema + disclaimer da emergência médica) eram só do guião
    // de futebol — o utilizador confirmou depois que ambos são para os três desportos (só o Diretor
    // de Campo é exclusivo do futebol, slide que nem existe nos outros guiões). Futsal e futebol de
    // praia partilham o mesmo texto de bullets nestes dois slides entre si (mas ligeiramente
    // diferente do futebol nalguns textos, ex.: bullet de "presença" tem uma redação própria) — daí
    // migração à parte desta, e não reaproveitar as duas anteriores. Mesma lógica de "só `db.guioes`,
    // nunca `db.jogos`" dos pontos 128/129 — edição de conteúdo já existente em ambos os casos.
    id: '2026-08-08-lema-emergencia-futsal-praia',
    aplicar: async () => {
      const novoTextoLema = 'Relembrar o lema "Elevamos o Futebol"'
      const novaDescricaoLema =
        'Objetivo: promover respeito e reforçar os valores de ética e integridade. Todos da organização temos um papel fundamental. Apelo: ao compromisso e fairplay no cumprimento das vossas funções para valorizarmos Futebol, Futsal e Futebol Praia'
      const novoDisclaimerEmergencia = 'Não estando presente, mencionar que reunirei à sua chegada'

      for (const guiaoId of ['guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (!guiao) continue

        const slideAbertura = guiao.slides.find((s) => s.tema === 'Apresentações e abertura')
        if (slideAbertura) {
          const b1 = slideAbertura.bullets.find((b) => b.texto === 'Apresentar-me e boas-vindas em nome da FPF')
          const b2 = slideAbertura.bullets.find((b) => b.texto === 'Fazer referência à presença de algum elemento presente na reunião')
          const b3 = slideAbertura.bullets.find((b) => b.texto === 'Apresentar equipa de arbitragem e mencionar associação')
          const b4 = slideAbertura.bullets.find((b) => b.texto === 'Relembrar o lema "Marcamos o Amanhã"' || b.texto === novoTextoLema)
          const b5 = slideAbertura.bullets.find((b) => b.texto === 'Identificar jogo e breve curiosidade')
          const b6 = slideAbertura.bullets.find((b) => b.texto === 'Agradecer receção, hospitalidade e agilidade')
          const b7 = slideAbertura.bullets.find(
            (b) => b.texto === 'Relembrar que existem procedimentos de violência, racismo, xenofobia e discriminação',
          )
          if (b1 && b2 && b3 && b4 && b5 && b6 && b7 && b4.texto !== novoTextoLema) {
            b4.texto = novoTextoLema
            b4.descricao = novaDescricaoLema
            slideAbertura.bullets = [b1, b4, b5, b2, b3, b6, b7]
          }
        }

        const slideEmergencia = guiao.slides.find((s) => s.tema === 'Emergência Médica')
        if (slideEmergencia?.pessoa && slideEmergencia.pessoa.descricao !== novoDisclaimerEmergencia) {
          slideEmergencia.pessoa.descricao = novoDisclaimerEmergencia
        }

        await db.guioes.update(guiaoId, { slides: guiao.slides })
      }
    },
  },
  {
    // Texto do bullet 2 do slide "Delegados ao jogo", nos três desportos. No futebol é mesmo o
    // bullet 2 ("Apenas o treinador de pé em permanência", descrição própria); em futsal/futebol de
    // praia o mesmo conteúdo já vinha fundido dentro da descrição do bullet 1 ("Solicitar
    // colaboração") — estrutura diferente pré-existente, não introduzida agora, por isso a correção
    // respeita a estrutura de cada guião em vez de a uniformizar à força. Edição de conteúdo já
    // existente — só `db.guioes`, nunca `db.jogos`, mesma regra dos pontos 128/129/130.
    id: '2026-08-08-delegados-treinador-permanencia',
    aplicar: async () => {
      const novoTexto =
        'a dar instruções, os restantes sentados e sem se pronunciarem sobre as incidências do jogo'

      const guiaoFutebol = await db.guioes.get('guiao-futebol')
      const bulletFutebol = guiaoFutebol?.slides
        .find((s) => s.tema === 'Delegados ao jogo')
        ?.bullets.find((b) => b.texto === 'Apenas o treinador de pé em permanência')
      if (guiaoFutebol && bulletFutebol && bulletFutebol.descricao !== `A dar instruções, os restantes sentados e sem se pronunciarem sobre as incidências do jogo`) {
        bulletFutebol.descricao = `A dar instruções, os restantes sentados e sem se pronunciarem sobre as incidências do jogo`
        await db.guioes.update('guiao-futebol', { slides: guiaoFutebol.slides })
      }

      for (const guiaoId of ['guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        const bullet = guiao?.slides
          .find((s) => s.tema === 'Delegados ao jogo')
          ?.bullets.find((b) => b.texto === 'Solicitar colaboração')
        const novaDescricaoCompleta = `Apenas o treinador de pé em permanência ${novoTexto}`
        if (guiao && bullet && bullet.descricao !== novaDescricaoCompleta) {
          bullet.descricao = novaDescricaoCompleta
          await db.guioes.update(guiaoId, { slides: guiao.slides })
        }
      }
    },
  },
  {
    // Correção ao ponto 129: o texto "Relembrar procedimento reposição multi bolas se for adotado"
    // tinha ficado como `descricao` do bullet "N.º de apanha-bolas" (bullet 1) — testado ao vivo,
    // reportado como incorretamente associado a esse bullet. Devia antes aparecer entre o bullet 1 e
    // o 2, sem pertencer a nenhum dos dois — não existia mecanismo para isso, por isso `Bullet` ganhou
    // um campo novo, `notaAntes` (`domain/guiao.ts`), desenhado antes do bullet a que está associado
    // (não numerado, sem contar para a numeração — `EcraReuniao`/`ModoApresentacao` renderizam-no como
    // um parágrafo à parte, fora do `<li>`/da contagem). Só `db.guioes`, nunca `db.jogos`, mesma regra
    // de sempre (edição de conteúdo já existente).
    id: '2026-08-08-nota-apanha-bolas-notaAntes',
    aplicar: async () => {
      const guiaoFutebol = await db.guioes.get('guiao-futebol')
      const slide = guiaoFutebol?.slides.find((s) => s.tema === 'Diretor de Campo')
      if (!guiaoFutebol || !slide) return

      const bulletApanhaBolas = slide.bullets.find((b) => b.texto === 'N.º de apanha-bolas')
      const bulletComportamentoLinear = slide.bullets.find((b) => b.texto === 'Relembrar comportamento linear')
      const novaNota = 'Relembrar procedimento reposição multi bolas se for adotado'
      if (!bulletComportamentoLinear || bulletComportamentoLinear.notaAntes === novaNota) return

      if (bulletApanhaBolas?.descricao === novaNota) {
        delete bulletApanhaBolas.descricao
      }
      bulletComportamentoLinear.notaAntes = novaNota
      await db.guioes.update('guiao-futebol', { slides: guiaoFutebol.slides })
    },
  },
  {
    // Slide "VAR — indicações ao clube" só devia aparecer com "Jogo com VAR" a sim E na Liga 3
    // Placard (jogos de outras competições com VAR não têm carrinha VAR nem TV Compound nestes
    // moldes). Não existia forma de restringir um slide por competição — só `ItemVerificacao`
    // (catálogo de verificações) tinha `competicoes`. `Slide` ganhou o mesmo campo (`domain/guiao.ts`),
    // `aplicavelACompeticao` (`domain/desporto.ts`) generalizada para aceitar qualquer um dos dois
    // tipos, e `resolverSlides` (`domain/resolucaoGuiao.ts`) ganhou um parâmetro `competicaoId`
    // obrigatório para aplicar o corte — ao contrário de `condicao`, a competição já é sempre
    // conhecida, não há "indeterminado" a respeitar aqui. Só `db.guioes`, edição de conteúdo já
    // existente, mesma regra de sempre.
    id: '2026-08-08-var-so-liga3',
    aplicar: async () => {
      const guiaoFutebol = await db.guioes.get('guiao-futebol')
      const slide = guiaoFutebol?.slides.find((s) => s.tema === 'VAR — indicações ao clube')
      if (!guiaoFutebol || !slide || slide.competicoes) return

      slide.competicoes = ['liga-3-placard']
      await db.guioes.update('guiao-futebol', { slides: guiaoFutebol.slides })
    },
  },
  {
    // Novo slide "Confirmação das Presenças", logo a seguir a "Dados do jogo", nos três desportos —
    // checklist estático de quem deve estar presente na reunião preparatória. Insere-se ANTES de
    // todos os outros slides (exceto "Dados do jogo"), por isso o `ordem` de todos os slides
    // seguintes tem de subir uma posição — incluindo o `ordemAlternativa.ordem` do "Gestor de
    // Segurança" (a posição que ocupa quando não há policiamento, hoje a mesma do slide "Segurança
    // (Força Policial)"). Só `db.guioes` (o molde) — ao contrário de bullets/campos novos dentro de
    // um slide já existente (pontos 127/134), aqui até slides já existentes mudam de posição, e
    // `ordem` já é editável pelo utilizador (reordenar slides em Configuração renumera tudo
    // sequencialmente, `EditorGuiao.tsx`) — arriscado demais presumir que um jogo já criado não
    // tinha uma ordem personalizada, por isso `db.jogos` fica sempre intocado aqui, sem exceção.
    // Slides identificados por tema (tolerante a algum não existir, ex.: "VAR"/"Diretor de Campo"
    // só no futebol); a posição de cada um dentro do array não importa, `resolverSlides` ordena
    // sempre pelo `ordem` final.
    id: '2026-08-08-confirmacao-presencas',
    aplicar: async () => {
      const bulletsPresencas = [
        { texto: 'Árbitro ou seu representante (4.º Árbitro)' },
        { texto: 'Delegados ao jogo dos clubes' },
        { texto: 'Comandante da Força de Segurança (PSP/GNR)' },
        { texto: 'Representante dos Serviços de Emergência Médica' },
        { texto: 'Gestor de Segurança (Coordenador de Segurança ou PCS, conforme o caso)' },
        { texto: 'Diretor de Campo e Diretores de Imprensa (em especial o da equipa visitada)' },
        { texto: 'Outros agentes relevantes (ex: Técnico do VAR), se aplicável' },
      ]

      // [tema, novo ordem] — cada guião só tem os temas que já tinha; os que faltam são ignorados.
      const novaOrdemPorGuiao: Record<string, [string, number][]> = {
        'guiao-futebol': [
          ['Apresentações e abertura', 3],
          ['Segurança (Força Policial)', 4],
          ['Emergência Médica', 5],
          ['VAR — indicações ao clube', 6],
          ['Diretor de Campo', 7],
          ['Gestor de Segurança', 8],
          ['Diretor de Comunicação', 9],
          ['Delegados ao jogo', 10],
          ['Countdown e arbitragem', 11],
        ],
        'guiao-futsal': [
          ['Apresentações e abertura', 3],
          ['Segurança (Força Policial)', 4],
          ['Emergência Médica', 5],
          ['Gestor de Segurança', 6],
          ['Diretor de Comunicação', 7],
          ['Delegados ao jogo', 8],
          ['Countdown e arbitragem', 9],
        ],
        'guiao-futebol-praia': [
          ['Apresentações e abertura', 3],
          ['Segurança (Força Policial)', 4],
          ['Emergência Médica', 5],
          ['Gestor de Segurança', 6],
          ['Diretor de Comunicação', 7],
          ['Delegados ao jogo', 8],
          ['Countdown e arbitragem', 9],
        ],
      }

      for (const [guiaoId, novaOrdem] of Object.entries(novaOrdemPorGuiao)) {
        const guiao = await db.guioes.get(guiaoId)
        if (!guiao) continue
        if (guiao.slides.some((s) => s.tema === 'Confirmação das Presenças')) continue

        guiao.slides.push({ ordem: 2, tema: 'Confirmação das Presenças', bullets: bulletsPresencas, campos: [] })
        for (const [tema, ordem] of novaOrdem) {
          const slide = guiao.slides.find((s) => s.tema === tema)
          if (slide) slide.ordem = ordem
        }
        const gestor = guiao.slides.find((s) => s.tema === 'Gestor de Segurança')
        const forcaPolicial = guiao.slides.find((s) => s.tema === 'Segurança (Força Policial)')
        if (gestor?.ordemAlternativa && forcaPolicial) gestor.ordemAlternativa.ordem = forcaPolicial.ordem

        await db.guioes.update(guiaoId, { slides: guiao.slides })
      }
    },
  },
  {
    // Ids estáveis por bullet (`Bullet.id`, `domain/guiao.ts`) — sem eles, a nova associação
    // campo→bullet por guião (pedido do utilizador para deixar de repetir a mesma configuração em
    // todos os jogos) não tem forma de saber a que bullet um campo está associado. Ao contrário
    // das outras migrações desta lista, isto não é conteúdo (texto/ordem) — é só metadados
    // estruturais, por isso seguro corrigir os DOIS ao mesmo tempo: `db.guioes` (molde) E
    // `db.jogos` (guião congelado por jogo, para a apresentação de jogos já criados também
    // funcionar). `atribuirIdsBullets` é idempotente (só atribui a quem ainda não tem), por isso
    // seguro correr sobre guiões/jogos que o utilizador já tenha editado entretanto.
    id: '2026-08-09-ids-bullets',
    aplicar: async () => {
      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (!guiao) continue
        await db.guioes.update(guiaoId, { slides: atribuirIdsBullets(guiao.slides) })
      }

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        await db.jogos.update(jogo.id, { guiaoCongelado: { ...jogo.guiaoCongelado, slides: atribuirIdsBullets(jogo.guiaoCongelado.slides) } })
      }
    },
  },
  {
    // Campo "Elementos da comunicação social" retirado do slide "Diretor de Comunicação" do
    // guião de FUTSAL — pedido explícito, só futsal nesta primeira ronda (futebol de praia
    // pedido a seguir, migração própria abaixo). Edição de conteúdo já existente — só
    // `db.guioes`, nunca `db.jogos`, mesma regra de sempre (jogos já criados mantêm o campo que
    // já lá estava).
    id: '2026-08-09-remove-elementos-comunicacao-futsal',
    aplicar: async () => {
      const guiaoFutsal = await db.guioes.get('guiao-futsal')
      const slide = guiaoFutsal?.slides.find((s) => s.tema === 'Diretor de Comunicação')
      if (!guiaoFutsal || !slide) return
      const antes = slide.campos.length
      slide.campos = slide.campos.filter((c) => c.campoRef !== 'elementos-comunicacao-social')
      if (slide.campos.length === antes) return
      await db.guioes.update('guiao-futsal', { slides: guiaoFutsal.slides })
    },
  },
  {
    // Mesma remoção do ponto anterior, agora também no futebol de praia (pedido a seguir, ambos
    // desportos afinal). Mesma regra: só `db.guioes`, nunca `db.jogos`.
    id: '2026-08-09-remove-elementos-comunicacao-praia',
    aplicar: async () => {
      const guiaoPraia = await db.guioes.get('guiao-futebol-praia')
      const slide = guiaoPraia?.slides.find((s) => s.tema === 'Diretor de Comunicação')
      if (!guiaoPraia || !slide) return
      const antes = slide.campos.length
      slide.campos = slide.campos.filter((c) => c.campoRef !== 'elementos-comunicacao-social')
      if (slide.campos.length === antes) return
      await db.guioes.update('guiao-futebol-praia', { slides: guiaoPraia.slides })
    },
  },
  {
    // Dois bullets novos no slide "Gestor de Segurança" do guião de futebol de praia — "Rega" e
    // "N.º de apanha-bolas" (já existem em futebol, no slide "Diretor de Campo", que não existe em
    // praia; aqui encaixam no Gestor de Segurança). Bullets completamente novos, nenhum jogo
    // alguma vez teve forma de os editar — seguro corrigir também `db.jogos` (guião congelado por
    // jogo), mesmo padrão do ponto 127. `atribuirIdsBullets` a seguir a cada `push` é essencial
    // aqui — ao contrário do seed (lido sempre através de `paraGuiao`, que já atribui ids), estes
    // bullets nascem diretamente nesta migração, sem passar por lá; sem isto, ficavam sem `id` e a
    // associação campo→bullet do ponto 141 não conseguia apontar para eles (testado ao vivo,
    // reportado como "não me está a deixar meter o número do bullet point").
    id: '2026-08-09-rega-apanha-bolas-praia',
    aplicar: async () => {
      const jaTemBullets = (bullets: { texto: string }[]) => bullets.some((b) => b.texto === 'Rega' || b.texto === 'N.º de apanha-bolas')
      const novosBullets = [{ texto: 'Rega' }, { texto: 'N.º de apanha-bolas' }]

      const guiaoPraia = await db.guioes.get('guiao-futebol-praia')
      const slide = guiaoPraia?.slides.find((s) => s.tema === 'Gestor de Segurança')
      if (guiaoPraia && slide && !jaTemBullets(slide.bullets)) {
        slide.bullets.push(...novosBullets)
        await db.guioes.update('guiao-futebol-praia', { slides: atribuirIdsBullets(guiaoPraia.slides) })
      }

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        const slideJogo = jogo.guiaoCongelado.slides.find((s) => s.tema === 'Gestor de Segurança')
        if (!slideJogo || jogo.guiaoCongelado.id !== 'guiao-futebol-praia' || jaTemBullets(slideJogo.bullets)) continue
        slideJogo.bullets.push(...novosBullets)
        await db.jogos.update(jogo.id, { guiaoCongelado: { ...jogo.guiaoCongelado, slides: atribuirIdsBullets(jogo.guiaoCongelado.slides) } })
      }
    },
  },
  {
    // Nova varredura de `atribuirIdsBullets` — a migração anterior já podia ter corrido num
    // dispositivo ANTES desta correção (o próprio id `2026-08-09-rega-apanha-bolas-praia` já
    // consta como aplicada, por isso arranjar a função ali não chega, nunca volta a correr).
    // `atribuirIdsBullets` é idempotente (só atribui a quem ainda não tem), por isso seguro
    // correr outra vez sobre tudo, sem risco de duplicar ou alterar ids já atribuídos.
    id: '2026-08-09-ids-bullets-sweep',
    aplicar: async () => {
      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (!guiao) continue
        await db.guioes.update(guiaoId, { slides: atribuirIdsBullets(guiao.slides) })
      }

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        await db.jogos.update(jogo.id, { guiaoCongelado: { ...jogo.guiaoCongelado, slides: atribuirIdsBullets(jogo.guiaoCongelado.slides) } })
      }
    },
  },
  {
    // Novo bullet "Acompanhar media" no slide "Diretor de Comunicação", nos três desportos — só
    // quando há media (condição "flash", já usada pelos outros bullets deste slide), logo a
    // seguir ao último bullet existente em cada guião (o do flash interview em futsal/praia, o do
    // VAR em futebol, que fica sempre por último). Bullet completamente novo, nenhum jogo alguma
    // vez teve forma de o editar — seguro corrigir `db.guioes` E `db.jogos` (mesmo padrão dos
    // pontos 127/143), com `atribuirIdsBullets` a seguir a cada escrita (lição do ponto 144: um
    // bullet nascido numa migração, sem passar por `paraGuiao`, fica sem `id` — e sem `id` a
    // associação campo→bullet não consegue apontar para ele).
    id: '2026-08-09-acompanhar-media',
    aplicar: async () => {
      const novoBullet = { texto: 'Acompanhar media', descricao: 'Após o jogo', condicao: { id: 'flash', quando: 'sim' as const } }
      const jaTem = (bullets: { texto: string }[]) => bullets.some((b) => b.texto === 'Acompanhar media')

      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        const slide = guiao?.slides.find((s) => s.tema === 'Diretor de Comunicação')
        if (guiao && slide && !jaTem(slide.bullets)) {
          slide.bullets.push(novoBullet)
          await db.guioes.update(guiaoId, { slides: atribuirIdsBullets(guiao.slides) })
        }
      }

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        const slide = jogo.guiaoCongelado.slides.find((s) => s.tema === 'Diretor de Comunicação')
        if (!slide || jaTem(slide.bullets)) continue
        slide.bullets.push(novoBullet)
        await db.jogos.update(jogo.id, { guiaoCongelado: { ...jogo.guiaoCongelado, slides: atribuirIdsBullets(jogo.guiaoCongelado.slides) } })
      }
    },
  },
  {
    // Desfaz o ponto anterior — pedido mal interpretado: "procedimento pós-jogo" não era um
    // bullet da Reunião, era algo do ecrã de Pós-jogo em si, sem relação nenhuma com o guião
    // ("não te pedi para criar um bullet point... não tem nada a ver com a reunião"). O bullet
    // já tinha chegado a correr no dispositivo de teste (migrações nunca repetem, e a lista de
    // migrações nunca se apaga — mesmo uma enganada fica registada), por isso a remoção também
    // precisa de ser uma migração própria, não basta editar o seed.
    id: '2026-08-09-desfazer-acompanhar-media',
    aplicar: async () => {
      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        const slide = guiao?.slides.find((s) => s.tema === 'Diretor de Comunicação')
        if (!guiao || !slide) continue
        const antes = slide.bullets.length
        slide.bullets = slide.bullets.filter((b) => b.texto !== 'Acompanhar media')
        if (slide.bullets.length !== antes) await db.guioes.update(guiaoId, { slides: guiao.slides })
      }

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        const slide = jogo.guiaoCongelado.slides.find((s) => s.tema === 'Diretor de Comunicação')
        if (!slide) continue
        const antes = slide.bullets.length
        slide.bullets = slide.bullets.filter((b) => b.texto !== 'Acompanhar media')
        if (slide.bullets.length !== antes) await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
      }
    },
  },
  {
    // "Acompanhar media" e "Acompanhar controlo antidopagem" (pontos 147/153) passam de `sim-nao`
    // simples a `sim-nao-com-texto-se-nao` (pede o motivo quando a resposta é "Não"); "Pedir/Enviar
    // lineups" ganha `maxAnexos: 2` (fotografias/documentos comprovativos quando "Entregue"). Estes
    // três campos já estavam semeados neste dispositivo (`db.campos` usa semeadura por linha, que
    // nunca atualiza uma linha já existente) — sem esta migração, o novo comportamento só chegava a
    // instalações de raiz. Não toca em `db.valoresCampos` já gravados (nenhum uso real ainda,
    // testado ao vivo só nesta sessão) — se algum jogo já tiver "Acompanhar media" respondido como
    // `true`/`false` (o formato antigo), o campo mostra-se por responder outra vez, nunca rebenta.
    id: '2026-08-09-tipo-campos-motivo-anexos',
    aplicar: async () => {
      const acompanharMedia = await db.campos.get('acompanhar-media')
      if (acompanharMedia && acompanharMedia.tipo !== 'sim-nao-com-texto-se-nao') {
        await db.campos.update('acompanhar-media', { tipo: 'sim-nao-com-texto-se-nao' })
      }

      const acompanharAntidopagem = await db.campos.get('acompanhar-controlo-antidopagem')
      if (acompanharAntidopagem && acompanharAntidopagem.tipo !== 'sim-nao-com-texto-se-nao') {
        await db.campos.update('acompanhar-controlo-antidopagem', { tipo: 'sim-nao-com-texto-se-nao' })
      }

      const lineups = await db.campos.get('pedir-enviar-lineups')
      if (lineups && lineups.maxAnexos !== 2) {
        await db.campos.update('pedir-enviar-lineups', { maxAnexos: 2 })
      }
    },
  },
  {
    // Só troca o texto se ainda for exatamente o antigo — a etiqueta é editável pelo utilizador em
    // Configuração > Campos, e a regra 7 do `CLAUDE.md` proíbe sobrescrever uma edição já feita em
    // silêncio; se o utilizador já mudou este texto por conta própria, esta migração não mexe.
    id: '2026-08-09-etiqueta-pedir-enviar-lineups',
    aplicar: async () => {
      const lineups = await db.campos.get('pedir-enviar-lineups')
      if (lineups && lineups.etiqueta === 'Pedir/Enviar lineups (whatsapp e email)') {
        await db.campos.update('pedir-enviar-lineups', {
          etiqueta: 'Pedir e enviar lineups (enviar mensagem no matchcenter e enviar por email)',
        })
      }
    },
  },
  {
    // Mesma cautela do ponto acima: só troca se ainda for o texto antigo, nunca sobrescreve uma
    // edição já feita pelo utilizador. Os dois novos procedimentos "Enviar mensagem no matchcenter
    // de resultado ao intervalo/final" (`enviar-mensagem-matchcenter-intervalo`/`-final`) são ids
    // novos — chegam sozinhos pela semeadura por linha, sem migração nenhuma.
    id: '2026-08-09-etiqueta-pedir-numeros-assistencia',
    aplicar: async () => {
      const assistencia = await db.campos.get('pedir-numeros-assistencia')
      if (assistencia && assistencia.etiqueta === 'Pedir números de Assistência') {
        await db.campos.update('pedir-numeros-assistencia', { etiqueta: 'Pedir números da Assistência ao intervalo' })
      }
    },
  },
  {
    // "Matchcenter" com maiúscula inicial, em todo o lado — pedido explícito do utilizador. Só
    // troca cada etiqueta se ainda for exatamente o texto minúsculo anterior (mesma cautela dos
    // dois pontos acima, regra 7 do `CLAUDE.md`); nunca sobrescreve uma edição do utilizador.
    id: '2026-08-09-matchcenter-maiuscula',
    aplicar: async () => {
      const lineups = await db.campos.get('pedir-enviar-lineups')
      if (lineups && lineups.etiqueta === 'Pedir e enviar lineups (enviar mensagem no matchcenter e enviar por email)') {
        await db.campos.update('pedir-enviar-lineups', {
          etiqueta: 'Pedir e enviar lineups (enviar mensagem no Matchcenter e enviar por email)',
        })
      }

      const intervalo = await db.campos.get('enviar-mensagem-matchcenter-intervalo')
      if (intervalo && intervalo.etiqueta === 'Enviar mensagem no matchcenter de resultado ao intervalo') {
        await db.campos.update('enviar-mensagem-matchcenter-intervalo', {
          etiqueta: 'Enviar mensagem no Matchcenter de resultado ao intervalo',
        })
      }

      const final = await db.campos.get('enviar-mensagem-matchcenter-final')
      if (final && final.etiqueta === 'Enviar mensagem no matchcenter de resultado final') {
        await db.campos.update('enviar-mensagem-matchcenter-final', { etiqueta: 'Enviar mensagem no Matchcenter de resultado final' })
      }
    },
  },
  {
    // "Acompanhar media"/"Acompanhar controlo antidopagem" trocam de rótulos "Sim"/"Não" para
    // "Ocorreu"/"Não ocorreu" — mesmo comportamento de sempre (motivo obrigatório só na resposta
    // negativa), só o tipo muda de `sim-nao-com-texto-se-nao` para `ocorreu-com-texto` (mesmo
    // padrão do ponto 154, que já trocou o tipo destes dois campos uma vez). Não toca em
    // `db.valoresCampos` já gravados — um jogo com um destes já respondido no formato antigo
    // (`estado: 'sim' | 'nao'`) simplesmente volta a aparecer por responder, sem rebentar (o
    // `estado` gravado deixa de bater certo com `'ocorreu' | 'nao-ocorreu'`, nunca lido às cegas).
    id: '2026-08-09-tipo-ocorreu-com-texto',
    aplicar: async () => {
      const acompanharMedia = await db.campos.get('acompanhar-media')
      if (acompanharMedia && acompanharMedia.tipo !== 'ocorreu-com-texto') {
        await db.campos.update('acompanhar-media', { tipo: 'ocorreu-com-texto' })
      }

      const acompanharAntidopagem = await db.campos.get('acompanhar-controlo-antidopagem')
      if (acompanharAntidopagem && acompanharAntidopagem.tipo !== 'ocorreu-com-texto') {
        await db.campos.update('acompanhar-controlo-antidopagem', { tipo: 'ocorreu-com-texto' })
      }
    },
  },
  {
    // "Recolha do ranking Puro Futebol" — novo campo obrigatório só da Liga 3 Placard. Os dois
    // procedimentos universais irmãos ("Como correu media?"/"Como correu controlo antidopagem?")
    // são ids novos em `campos.json`, chegam sozinhos pela semeadura por linha — mas `liga-3-placard`
    // já existe como linha semeada em `db.competicoes` (semeadura por linha nunca atualiza uma
    // linha já existente, e `Competicao.camposObrigatorios` vive dentro dela), por isso a nova
    // referência só chega a dispositivos já usados através desta migração. Só acrescenta se ainda
    // não estiver lá (idempotente, nunca duplica) — cobre também o caso de o utilizador já ter
    // adicionado esta referência por conta própria em Configuração > Competições.
    id: '2026-08-10-recolha-ranking-puro-futebol',
    aplicar: async () => {
      const competicao = await db.competicoes.get('liga-3-placard')
      if (!competicao) return
      const jaTem = competicao.camposObrigatorios.some((c) => c.campoRef === 'recolha-ranking-puro-futebol')
      if (jaTem) return
      await db.competicoes.update('liga-3-placard', {
        camposObrigatorios: [...competicao.camposObrigatorios, { campoRef: 'recolha-ranking-puro-futebol', momento: 'pos', obrigatorio: true }],
      })
    },
  },
  {
    // "Como correu media?"/"Como correu controlo antidopagem?" passam a antepenúltimo/penúltimo
    // dos procedimentos de Pós-jogo (depois de "Controlo da disciplina...", antes de "Fazer
    // debriefing final") — só `ordem` muda, nunca editável pelo utilizador (sem UI própria em
    // Configuração > Campos), por isso sem a cautela de "só troca se ainda for o valor antigo"
    // dos pontos que mexem em `etiqueta`.
    id: '2026-08-10-ordem-como-correu',
    aplicar: async () => {
      const media = await db.campos.get('como-correu-media')
      if (media && media.ordem !== 8.1) {
        await db.campos.update('como-correu-media', { ordem: 8.1 })
      }

      const antidopagem = await db.campos.get('como-correu-controlo-antidopagem')
      if (antidopagem && antidopagem.ordem !== 8.2) {
        await db.campos.update('como-correu-controlo-antidopagem', { ordem: 8.2 })
      }
    },
  },
  {
    // Correção ao ponto anterior (id `2026-08-10-recolha-ranking-puro-futebol`, nunca editada —
    // migrações já enviadas não se tocam): "Recolha do ranking Puro Futebol" tinha sido modelada
    // como campo obrigatório da competição (categoria "Campos da competição"), mas é um
    // PROCEDIMENTO do delegado (categoria "Procedimentos") — os dados do ranking em si já são o
    // `ranking-puro-futebol` existente; isto é só a ação de os ir recolher. Desfaz a referência
    // errada em `liga-3-placard.camposObrigatorios`, se lá tiver chegado a ser posta pela migração
    // anterior — mesmo padrão de "desfazer" já usado (`2026-08-09-desfazer-acompanhar-media`).
    id: '2026-08-10-desfazer-recolha-ranking-como-competicao',
    aplicar: async () => {
      const competicao = await db.competicoes.get('liga-3-placard')
      if (!competicao) return
      const semReferencia = competicao.camposObrigatorios.filter((c) => c.campoRef !== 'recolha-ranking-puro-futebol')
      if (semReferencia.length !== competicao.camposObrigatorios.length) {
        await db.competicoes.update('liga-3-placard', { camposObrigatorios: semReferencia })
      }
    },
  },
  {
    // "Recolha do ranking Puro Futebol" passa a Procedimento universal restrito à Liga 3 Placard
    // (`competicoes: ['liga-3-placard']`, mesmo mecanismo de `aplicavelACompeticao` já usado em
    // `ItemVerificacao`/`Guiao.Slide`) — o campo já estava semeado (turno anterior) sem estes
    // campos, por isso precisa da migração. `universal`/`ordem`/`competicoes` não são editáveis
    // pelo utilizador (sem UI própria em Configuração > Campos, ao contrário de `momento`), por
    // isso troca sempre, sem a cautela de "só se ainda for o valor antigo".
    id: '2026-08-10-recolha-ranking-como-procedimento',
    aplicar: async () => {
      const campo = await db.campos.get('recolha-ranking-puro-futebol')
      if (campo && !campo.universal) {
        await db.campos.update('recolha-ranking-puro-futebol', {
          momento: 'pos',
          universal: true,
          ordem: 8.05,
          competicoes: ['liga-3-placard'],
        })
      }
    },
  },
  {
    // "Pedir e enviar lineups"/"Fazer e enviar lineup final" ganham o botão "Enviar por email"
    // (`Campo.emailDestino`/`assuntoEmail`) — ambos já estavam semeados (o 1.º desde sempre, o 2.º
    // desde um turno anterior), por isso precisam da migração. Nenhum dos dois campos é editável
    // pelo utilizador (sem UI própria em Configuração > Campos, ao contrário de `etiqueta`), por
    // isso troca sempre, sem a cautela de "só se ainda for o valor antigo".
    id: '2026-08-11-email-lineups',
    aplicar: async () => {
      const pedir = await db.campos.get('pedir-enviar-lineups')
      if (pedir && !pedir.emailDestino) {
        await db.campos.update('pedir-enviar-lineups', { emailDestino: 'equipas.jogo@fpf.pt', assuntoEmail: 'Lineups' })
      }

      const fazer = await db.campos.get('fazer-enviar-lineup-final')
      if (fazer && !fazer.emailDestino) {
        await db.campos.update('fazer-enviar-lineup-final', { emailDestino: 'equipas.jogo@fpf.pt', assuntoEmail: 'Lineup Final' })
      }
    },
  },
  {
    // Correção ao ponto anterior (id `2026-08-11-email-lineups`, nunca editada): `assuntoEmail`
    // passa a ser só o "tipo" do meio do assunto ("LINEUP INICIAL"/"LINEUP FINAL") — o assunto
    // completo agora é composto em tempo real com a competição e as duas equipas
    // (`formatarAssuntoEmailLineup`, `domain/formatacao.ts`), pedido do utilizador: "{competição} |
    // LINEUP INICIAL | {visitada} X {visitante}". Só troca se ainda for exatamente o texto antigo
    // (nunca editável pelo utilizador, mas mesma cautela por segurança).
    id: '2026-08-11-assunto-email-lineups-tipo',
    aplicar: async () => {
      const pedir = await db.campos.get('pedir-enviar-lineups')
      if (pedir && pedir.assuntoEmail === 'Lineups') {
        await db.campos.update('pedir-enviar-lineups', { assuntoEmail: 'LINEUP INICIAL' })
      }

      const fazer = await db.campos.get('fazer-enviar-lineup-final')
      if (fazer && fazer.assuntoEmail === 'Lineup Final') {
        await db.campos.update('fazer-enviar-lineup-final', { assuntoEmail: 'LINEUP FINAL' })
      }
    },
  },
  {
    // F4 — motor de geração do BOJ: `dadosFicheiro` da configuração `boletim-organizacao-jogo`
    // troca de forma por inteiro (definições de campo inline → referências `campoId` à biblioteca
    // partilhada, `alimentadoPor`/`origem` formalizados, ver `domain/boletim.ts`). Nunca editável
    // por UI até agora (só `frasesModelo`/`fragmentos` o são, `EditorConfiguracaoRelatorio.tsx`) —
    // por isso sobrescrita incondicional, mesmo padrão já usado para outros campos não expostos em
    // Configuração (ex.: `emailDestino`, ponto 176).
    id: '2026-08-12-boj-dadosficheiro-v2',
    aplicar: async () => {
      await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: bojSeed })
    },
  },
  {
    // "1.ª linha de publicidade" e "Elementos da comunicação social" já estavam semeados como
    // campos órfãos (definidos na biblioteca, nunca referenciados por nenhum guião nem
    // competição) — passam a `universal: true` para servirem de fonte ao BOJ ("Publicidade das
    // competições" e "Organização da imprensa", decisões 1/3 do plano). Nenhum dos dois campos é
    // editável pelo utilizador (sem UI própria para `universal`/`momento` em Configuração >
    // Campos), por isso troca sempre, sem a cautela de "só se ainda for o valor antigo".
    id: '2026-08-12-ativa-campos-orfaos-boj',
    aplicar: async () => {
      const publicidade = await db.campos.get('primeira-linha-publicidade')
      if (publicidade && !publicidade.universal) {
        await db.campos.update('primeira-linha-publicidade', { universal: true, momento: 'pos' })
      }

      const elementosComunicacao = await db.campos.get('elementos-comunicacao-social')
      if (elementosComunicacao && !elementosComunicacao.universal) {
        await db.campos.update('elementos-comunicacao-social', { universal: true, momento: 'pos' })
      }
    },
  },
  {
    // `ItemVerificacao.papel: 'superficie-jogo'` (novo) marca, sem ramificar por desporto (regra 4
    // do `CLAUDE.md`), qual item do catálogo de verificações é "a superfície de jogo" em cada
    // desporto — `relvado` no futebol, `pavimento` no futsal, `areia` no futebol de praia — para o
    // BOJ ("Condições do Relvado/Piso", decisão 2) o encontrar sem um id fixo. Edição de linhas já
    // existentes em `db.desportos` (catalogoVerificacoes), mesmo padrão de sempre (ex.: ponto
    // "peanha-bandeirolas").
    id: '2026-08-12-papel-superficie-jogo',
    aplicar: async () => {
      const porDesporto: Record<string, string> = { futebol: 'relvado', futsal: 'pavimento', 'futebol-praia': 'areia' }
      for (const [desportoId, itemId] of Object.entries(porDesporto)) {
        const desporto = await db.desportos.get(desportoId)
        const item = desporto?.catalogoVerificacoes.find((i) => i.id === itemId)
        if (desporto && item && item.papel !== 'superficie-jogo') {
          item.papel = 'superficie-jogo'
          await db.desportos.update(desportoId, { catalogoVerificacoes: desporto.catalogoVerificacoes })
        }
      }
    },
  },
  {
    // Desfaz o ponto "F4 BOJ (1/N)": os 12 `Campo`s novos e os 2 órfãos ativados (`universal: true`)
    // nunca deviam ter sido Procedimentos — pedido do utilizador, testado ao vivo: "retira todos os
    // campos que adicionaste nos procedimentos, nem sequer são procedimentos... são respondidos
    // diretamente no wizard ou vêm dos registos do BOJ". Elimina por completo os 12 novos (e
    // qualquer `ValorCampo` que já lá apontasse, testado neste dispositivo esta sessão — sem isto
    // ficavam órfãos, sem campo nenhum a resolvê-los, embora inofensivos por não aparecerem em lado
    // nenhum); os 2 órfãos originais voltam ao estado de sempre (nunca `universal`, sem `momento`),
    // continuam a existir na biblioteca, só deixam de ser Pendentes. Mesmo padrão de "desfazer" já
    // usado (`2026-08-09-desfazer-acompanhar-media`).
    id: '2026-08-12-desfazer-campos-procedimentos-boj',
    aplicar: async () => {
      const idsRemovidos = [
        'receita-bruta',
        'ecra-gigante-utilizacao',
        'internet-sala-delegado',
        'requisitos-medicos-minimos',
        'marcas-tunel',
        'marcas-bancos-suplentes',
        'marcas-1a-linha-bancadas',
        'marcas-2a-linha-bancadas',
        'pub-flash-competicoes',
        'pub-conferencia-competicoes',
        'pub-zona-mista-competicoes',
        'clube-tem-gestor-seguranca',
      ]
      await db.transaction('rw', [db.campos, db.valoresCampos], async () => {
        // `campoId` não é campo indexado em `valoresCampos` (só existe como `[jogoId+campoId]`) —
        // sem `jogoId` nenhum à mão (migração global, não por jogo), varre tudo com `.filter()` em
        // vez de `.where()`; aceitável aqui por ser uma migração pontual, não um caminho quente.
        await db.valoresCampos.filter((v) => idsRemovidos.includes(v.campoId)).delete()
        await db.campos.bulkDelete(idsRemovidos)
      })

      for (const id of ['primeira-linha-publicidade', 'elementos-comunicacao-social']) {
        const campo = await db.campos.get(id)
        if (campo?.universal) {
          await db.campos.update(id, { universal: undefined, momento: undefined })
        }
      }
    },
  },
  {
    // Continuação do ponto anterior: as secções "diretas" do BOJ (Informações Gerais, Apoio
    // Médico, Organização Comercial, Organização de Segurança) passam de `tipo: 'campos'` a
    // `tipo: 'texto-livre'` — sem Campo/pendente próprio nenhum, respondidas diretamente no
    // wizard. `dadosFicheiro` já tinha sido sobrescrito uma vez (`2026-08-12-boj-dadosficheiro-v2`,
    // id diferente, nunca reaplica) — precisa de nova migração para chegar a este dispositivo.
    id: '2026-08-12-boj-dadosficheiro-v3',
    aplicar: async () => {
      await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: bojSeed })
    },
  },
  {
    // "Preparação do jogo" passa a referenciar também o novo procedimento pós-jogo
    // `comportamento-apanha-bolas` — dadosFicheiro já sobrescrito duas vezes antes (v2/v3, ids
    // diferentes, nunca reaplicam), precisa de nova migração para chegar a este dispositivo.
    id: '2026-08-12-boj-dadosficheiro-v4',
    aplicar: async () => {
      await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: bojSeed })
    },
  },
  {
    // Liga toda a informação já recolhida pela app que ainda não entrava no BOJ: Internet
    // (Informações Gerais), cor dos coletes/local de aquecimento/rega em futebol de praia
    // (Preparação do jogo), ambulâncias/DAE/macas/responsável médico/comandante da força
    // policial/PCSs (novos blocos) e a nova "Equipa de Arbitragem" (árbitro, assistentes, VAR/AVAR,
    // observador, cronometrista, técnico de limpeza). dadosFicheiro já sobrescrito três vezes antes
    // (v2/v3/v4, ids diferentes, nunca reaplicam), precisa de nova migração para chegar a este
    // dispositivo.
    id: '2026-08-12-boj-dadosficheiro-v5',
    aplicar: async () => {
      await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: bojSeed })
    },
  },
  {
    // Etiqueta genérica "Internet" trocada por "Ligação à Internet — Sala de Delegado", a mesma
    // pergunta do BOJ oficial — só o texto muda, o `tipo` (`sim-nao`) fica igual para não invalidar
    // respostas já gravadas neste campo (mudar de tipo exigiria converter o valor guardado).
    id: '2026-08-12-etiqueta-internet-sala-delegado',
    aplicar: async () => {
      const campo = await db.campos.get('internet')
      if (campo && campo.etiqueta !== 'Ligação à Internet — Sala de Delegado') {
        await db.campos.update('internet', { etiqueta: 'Ligação à Internet — Sala de Delegado' })
      }
    },
  },
  {
    // Comparação campo a campo com o BOJ oficial (fotos do formulário): acrescenta "Competição" ao
    // cabeçalho, Receita Bruta/Ecrã Gigante a Informações Gerais, Requisitos Médicos Mínimos a Apoio
    // Médico, marcas concorrentes/publicidade das competições a Organização Comercial — e corrige um
    // bug real (`gerarSeccaoTextoLivre` não olhava para `equipa` em campos `ambito: 'por-equipa'`
    // como `diretor-imprensa`/`gestor-seguranca`, nunca mostrava valor nenhum em "Organização da
    // imprensa"/"Organização de Segurança"). dadosFicheiro já sobrescrito cinco vezes antes
    // (v2..v5, ids diferentes, nunca reaplicam), precisa de nova migração para chegar a este
    // dispositivo.
    id: '2026-08-12-boj-dadosficheiro-v6',
    aplicar: async () => {
      await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: bojSeed })
    },
  },
  {
    // "Requisitos médicos mínimos" só faz sentido quando a emergência médica é por entidade
    // externa (ambulância medicalizada + equipa médica) — pelas equipas médicas dos próprios
    // clubes não há requisitos mínimos nenhuns a cumprir (esclarecido pelo utilizador). `condicao`
    // ausente na primeira versão deste campo (ponto 201, já semeado nalguns dispositivos sem esta
    // condição) — idempotente, só aplica se ainda não estiver lá.
    id: '2026-08-12-condicao-requisitos-medicos-minimos',
    aplicar: async () => {
      const campo = await db.campos.get('requisitos-medicos-minimos')
      if (campo && !campo.condicao) {
        await db.campos.update('requisitos-medicos-minimos', { condicao: { id: 'emergencia-externa', quando: 'sim' } })
      }
    },
  },
  {
    // Desfeita a migração anterior: o utilizador esclareceu que "Requisitos médicos mínimos",
    // "Entidade" e "N.º de elementos" têm de ser sempre respondidos no BOJ — Sim/Não, entidade e
    // número, mesmo quando a emergência médica é pelas equipas médicas dos clubes (nesse caso só
    // não há requisito MÍNIMO a cumprir, mas a pergunta em si continua a fazer sentido, não
    // desaparece). Nunca editar a migração anterior — corrige aqui, ao estilo "desfazer".
    id: '2026-08-12-desfazer-condicao-requisitos-medicos-minimos',
    aplicar: async () => {
      const campo = await db.campos.get('requisitos-medicos-minimos')
      if (campo?.condicao) {
        await db.campos.update('requisitos-medicos-minimos', { condicao: undefined })
      }
    },
  },
  {
    // Mesmo esclarecimento aplicado a "Entidade"/"N.º de elementos" (`em-entidade`/`em-num-elementos`)
    // — referenciados com `condicao: emergencia-externa/sim` em cada guião (não são `universal`,
    // só existem lá dentro). Corrige o molde (`db.guioes`, novos jogos) e também os jogos já
    // criados (`Jogo.guiaoCongelado`, cópia congelada na criação — sem isto a correção nunca
    // chegava a jogos já existentes, mesmo depois de corrigir o molde). Seguro tocar em jogos já
    // criados aqui: só torna um campo sempre visível que antes podia estar escondido, nunca apaga
    // uma resposta já dada.
    id: '2026-08-12-entidade-elementos-emergencia-sempre-pedidos',
    aplicar: async () => {
      function removerCondicaoEmergencia(slides: { campos: { campoRef: string; condicao?: unknown }[] }[]): boolean {
        let alterado = false
        for (const slide of slides) {
          for (const ref of slide.campos) {
            if ((ref.campoRef === 'em-entidade' || ref.campoRef === 'em-num-elementos') && ref.condicao) {
              ref.condicao = undefined
              alterado = true
            }
          }
        }
        return alterado
      }

      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (guiao && removerCondicaoEmergencia(guiao.slides)) {
          await db.guioes.update(guiaoId, { slides: guiao.slides })
        }
      }

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        if (removerCondicaoEmergencia(jogo.guiaoCongelado.slides)) {
          await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
        }
      }
    },
  },
  {
    // Esclarecimento final do utilizador: "Requisitos médicos mínimos" nunca foi suposto ser uma
    // pergunta própria — é sempre a mesma resposta da condição "Emergência médica por entidade
    // externa" (não pelas equipas), já dada nas condições da reunião: sim → Sim, não → Não,
    // automático. Volta a desfazer o `Campo` (create-then-delete-then-recreate-then-delete outra
    // vez, ao estilo do ponto 189 — nunca editar uma migração já aplicada). `em-entidade`/
    // `em-num-elementos` voltam a ter a condição `emergencia-externa/sim` (o ponto 203 tinha-a
    // removido por engano — só fazem sentido quando a emergência É externa, "já recolho na reunião
    // preparatória" nas palavras do próprio utilizador). Corrige `db.guioes` E `db.jogos`
    // (`guiaoCongelado`), mesmo padrão do ponto 203.
    id: '2026-08-12-emergencia-medica-derivada-da-condicao',
    aplicar: async () => {
      await db.transaction('rw', [db.campos, db.valoresCampos], async () => {
        await db.valoresCampos.filter((v) => v.campoId === 'requisitos-medicos-minimos').delete()
        await db.campos.delete('requisitos-medicos-minimos')
      })

      function restaurarCondicaoEmergencia(slides: { campos: { campoRef: string; condicao?: unknown }[] }[]): boolean {
        let alterado = false
        for (const slide of slides) {
          for (const ref of slide.campos) {
            if ((ref.campoRef === 'em-entidade' || ref.campoRef === 'em-num-elementos') && !ref.condicao) {
              ref.condicao = { id: 'emergencia-externa', quando: 'sim' }
              alterado = true
            }
          }
        }
        return alterado
      }

      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (guiao && restaurarCondicaoEmergencia(guiao.slides)) {
          await db.guioes.update(guiaoId, { slides: guiao.slides })
        }
      }

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        if (restaurarCondicaoEmergencia(jogo.guiaoCongelado.slides)) {
          await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
        }
      }

      await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: bojSeed })
    },
  },
  {
    // Esclarecimento do utilizador sobre "Presença de marcas concorrentes"/"Publicidade das
    // competições" (ponto 201): "todos estes campos nao sao procedimentos, sao verificações que
    // depois acabam por dar resposta aos campos do boj" — os 7 `Campo`s universais que eu tinha
    // criado (marcas-tunel, marcas-bancos-suplentes, marcas-primeira-linha-bancadas,
    // marcas-segunda-linha-bancadas, publicidade-flash, publicidade-conferencia-imprensa,
    // publicidade-zona-mista) passam a itens de `catalogoVerificacoes` (vistoria pré-jogo, ok/
    // anomalia/na — mesmo mecanismo do Relvado/Balneários), nunca uma pergunta Sim/Não à parte. As
    // duas secções do BOJ passam de `texto-livre` a `agregada` (`verificacoesPorItens`, novo
    // `OrigemAgregadaBoj`), a par de "Condições do Relvado/Estádio". `db.desportos` ganha os 7 itens
    // novos em cada um dos três desportos (mesmo id/etiqueta, ao estilo de `publicidade-1a-linha`,
    // já assim replicado); os 7 `Campo`s são apagados de vez (`db.campos`/`db.valoresCampos`, mesmo
    // padrão do ponto 189).
    id: '2026-08-12-marcas-publicidade-viram-verificacoes',
    aplicar: async () => {
      const novosItens: ItemVerificacao[] = [
        { id: 'marcas-tunel', etiqueta: 'Marcas concorrentes — Túnel' },
        { id: 'marcas-bancos-suplentes', etiqueta: 'Marcas concorrentes — Bancos de suplentes' },
        { id: 'marcas-1a-linha-bancadas', etiqueta: 'Marcas concorrentes — 1.ª linha ou muro de bancadas' },
        { id: 'marcas-2a-linha-bancadas', etiqueta: 'Marcas concorrentes — 2.ª linha ou muro de bancadas' },
        { id: 'publicidade-flash', etiqueta: 'Publicidade das competições — Flash' },
        { id: 'publicidade-conferencia-imprensa', etiqueta: 'Publicidade das competições — Conferência de Imprensa' },
        { id: 'publicidade-zona-mista', etiqueta: 'Publicidade das competições — Zona mista' },
      ]
      for (const desportoId of ['futebol', 'futsal', 'futebol-praia']) {
        const desporto = await db.desportos.get(desportoId)
        if (!desporto) continue
        const idsExistentes = new Set(desporto.catalogoVerificacoes.map((i) => i.id))
        const emFalta = novosItens.filter((i) => !idsExistentes.has(i.id))
        if (emFalta.length === 0) continue
        await db.desportos.update(desportoId, { catalogoVerificacoes: [...desporto.catalogoVerificacoes, ...emFalta] })
      }

      const idsRemovidos = [
        'marcas-tunel',
        'marcas-bancos-suplentes',
        'marcas-primeira-linha-bancadas',
        'marcas-segunda-linha-bancadas',
        'publicidade-flash',
        'publicidade-conferencia-imprensa',
        'publicidade-zona-mista',
      ]
      await db.transaction('rw', [db.campos, db.valoresCampos], async () => {
        await db.valoresCampos.filter((v) => idsRemovidos.includes(v.campoId)).delete()
        await db.campos.bulkDelete(idsRemovidos)
      })

      await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: bojSeed })
    },
  },
  {
    // Pedido do utilizador, a partir de uma captura de ecrã da checklist: os 7 itens novos do ponto
    // 205 devem ficar por esta ordem logo a seguir a "1.ª linha de publicidade" — a migração anterior
    // só acrescentava ao fundo da lista (`[...existentes, ...novosItens]`), por isso um dispositivo
    // que já a tinha corrido ficava com a ordem errada, mesmo já tendo os 7 itens. Move-os para a
    // posição certa, sem apagar nem recriar nada (preserva verificações já registadas nesses itens).
    id: '2026-08-12-ordem-marcas-publicidade',
    aplicar: async () => {
      const idsOrdenados = [
        'marcas-tunel',
        'marcas-bancos-suplentes',
        'marcas-1a-linha-bancadas',
        'marcas-2a-linha-bancadas',
        'publicidade-flash',
        'publicidade-conferencia-imprensa',
        'publicidade-zona-mista',
      ]
      for (const desportoId of ['futebol', 'futsal', 'futebol-praia']) {
        const desporto = await db.desportos.get(desportoId)
        if (!desporto) continue
        const indicePublicidade1aLinha = desporto.catalogoVerificacoes.findIndex((i) => i.id === 'publicidade-1a-linha')
        if (indicePublicidade1aLinha === -1) continue

        const jaOrdenado = idsOrdenados.every(
          (id, indice) => desporto.catalogoVerificacoes[indicePublicidade1aLinha + 1 + indice]?.id === id,
        )
        if (jaOrdenado) continue

        const itensAMover = idsOrdenados
          .map((id) => desporto.catalogoVerificacoes.find((i) => i.id === id))
          .filter((i): i is ItemVerificacao => i !== undefined)
        const restantes = desporto.catalogoVerificacoes.filter((i) => !idsOrdenados.includes(i.id))
        const novoIndice = restantes.findIndex((i) => i.id === 'publicidade-1a-linha')
        const catalogoReordenado = [...restantes.slice(0, novoIndice + 1), ...itensAMover, ...restantes.slice(novoIndice + 1)]
        await db.desportos.update(desportoId, { catalogoVerificacoes: catalogoReordenado })
      }
    },
  },
  {
    // F4: RO (Relatório de Ocorrências) passa a ser gerado pela app, "em tudo idêntico ao BOJ" —
    // primeira vez que `relatorio-ocorrencias.json` muda desde que foi semeado (a linha já existe
    // em qualquer dispositivo desde sempre, `seedImport.ts`). Cabeçalho ganha "Competição" (mesmo
    // ajuste já feito ao BOJ) e os 3 campos de "Segurança" do topo do formulário oficial
    // (PSP/GNR, N.º de agentes, N.º de ARD), antes soltos num array `seguranca` à parte nunca
    // consumido — juntam-se ao `cabecalho` único que o motor de geração (`geracaoRo.ts`) lê.
    id: '2026-08-13-ro-dadosficheiro-v1',
    aplicar: async () => {
      await db.configuracoesRelatorio.update('relatorio-ocorrencias', { dadosFicheiro: roSeed })
    },
  },
  {
    // Cada `SeccaoRo` ganha `etiquetaCurta` (ex.: "Pirotecnia" em vez do título oficial completo,
    // "Uso de material pirotécnico / apontadores / laser / cartazes / tarjas") — o título oficial
    // não cabia no badge de tema nem no dropdown do Registo de Ocorrências. Mesma técnica da v1:
    // sobrescreve `dadosFicheiro` por inteiro com o `roSeed` atual (nunca editável pelo utilizador,
    // ao contrário de `frasesModelo`/`fragmentos` — sempre seguro sobrescrever).
    id: '2026-08-13-ro-dadosficheiro-v2',
    aplicar: async () => {
      await db.configuracoesRelatorio.update('relatorio-ocorrencias', { dadosFicheiro: roSeed })
    },
  },
  {
    // A v2 (acima) tinha posto `etiquetaCurta` em cada `SeccaoRo` para caber no badge/dropdown de
    // tema — mas "tema" nunca devia ter sido o mesmo conceito que "secção oficial do formulário"
    // (`SeccaoRo`): um tema como "Atrasos" (ver migração seguinte) agrupa ocorrências de várias
    // secções oficiais, nunca corresponde a uma de per si. `ConfiguracaoRo` ganha `temas:
    // TemaOcorrencia[]`, uma lista à parte, mais fina (10 temas), só para classificação/sugestão de
    // frases-modelo — nunca para a estrutura do relatório em si, que continua fixa nas 6 secções do
    // formulário em papel. `SeccaoRo` perde `etiquetaCurta` (deixou de ter uso). Mesma técnica de
    // sempre: sobrescreve `dadosFicheiro` por inteiro (nunca editável pelo utilizador).
    id: '2026-08-13-ro-dadosficheiro-v3',
    aplicar: async () => {
      await db.configuracoesRelatorio.update('relatorio-ocorrencias', { dadosFicheiro: roSeed })
    },
  },
  {
    // Pedido do utilizador, ao ver o formulário populado: "os atrasos estao dentro de incidentes
    // com publico, o que nao faz sentido, cria um novo tema Atrasos e move os templates de atrasos
    // para lá" — e, a pedido do mesmo balanço, mais três novos temas por subdivisão: "Tarjas e
    // Cartazes" (separado de "Pirotecnia" — bandeiras/tarjas não são material pirotécnico),
    // "Danos Materiais" (separado de "Organização e Segurança") e "Comunicação Social" (a
    // "Comparência na flash interview" não é um incidente de segurança). Também remove a palavra
    // "tarjas" do texto da frase "pirotecnia" (pedido explícito, o material ali descrito nunca
    // inclui tarjas — essas têm frase própria). `frasesModelo`/`fragmentos` são a biblioteca
    // editável pelo utilizador (`EditorConfiguracaoRelatorio.tsx`) — ao contrário de
    // `dadosFicheiro`, nunca se sobrescrevem incondicionalmente; cada troca só se aplica se a frase
    // ainda tiver exatamente o `seccao`/`texto` antigo, para nunca substituir uma edição já feita
    // pelo utilizador na biblioteca (regra 7 do `CLAUDE.md`, mesma cautela de
    // `2026-08-11-assunto-email-lineups-tipo`).
    id: '2026-08-13-ro-frasesmodelo-temas',
    aplicar: async () => {
      const RECLASSIFICACOES: Record<string, { de: string; para: string }> = {
        'atraso-entrada': { de: 'incidentes-publico', para: 'atrasos' },
        'atraso-reinicio-ambas': { de: 'incidentes-publico', para: 'atrasos' },
        'atraso-balneario': { de: 'incidentes-publico', para: 'atrasos' },
        'atraso-nao-imputavel': { de: 'incidentes-publico', para: 'atrasos' },
        'condicoes-terreno': { de: 'organizacao-seguranca', para: 'atrasos' },
        'iluminacao-avaria': { de: 'organizacao-seguranca', para: 'atrasos' },
        'bandeiras-tarjas': { de: 'pirotecnico', para: 'tarjas-cartazes' },
        'tarjas-nao-autorizadas': { de: 'pirotecnico', para: 'tarjas-cartazes' },
        'danos-recinto': { de: 'organizacao-seguranca', para: 'danos' },
        'danos-autocarro': { de: 'organizacao-seguranca', para: 'danos' },
        'flash-comparencia': { de: 'incidentes-publico', para: 'comunicacao-social' },
      }
      const TEXTO_PIROTECNIA_ANTIGO = 'mormente cachecóis, camisolas, tarjas e bandeiras'
      const TEXTO_PIROTECNIA_NOVO = 'mormente cachecóis, camisolas e bandeiras'

      const config = await db.configuracoesRelatorio.get('relatorio-ocorrencias')
      if (!config) return

      let mudou = false
      const frasesModelo = config.frasesModelo.map((f) => {
        let seccao = f.seccao
        let texto = f.texto
        const reclassificacao = RECLASSIFICACOES[f.id]
        if (reclassificacao && f.seccao === reclassificacao.de) {
          seccao = reclassificacao.para
          mudou = true
        }
        if (f.id === 'pirotecnia' && f.texto.includes(TEXTO_PIROTECNIA_ANTIGO)) {
          texto = f.texto.replace(TEXTO_PIROTECNIA_ANTIGO, TEXTO_PIROTECNIA_NOVO)
          mudou = true
        }
        return seccao !== f.seccao || texto !== f.texto ? { ...f, seccao, texto } : f
      })
      if (mudou) await db.configuracoesRelatorio.update('relatorio-ocorrencias', { frasesModelo })
    },
  },
  {
    // Novo período "Intervalo" em `estruturaTempo.periodos`, entre as partes/períodos de jogo —
    // pedido do utilizador: "adiciona um 3º botão para intervalo". Dentro de uma linha já existente
    // de `db.desportos` (semeadura por linha nunca atualiza linhas já existentes), por isso precisa
    // desta migração para chegar a dispositivos já usados; o seed (`desportos.json`) já tem os
    // períodos novos para instalações de raiz. `duracaoMin` por desporto confirmado pelo utilizador
    // (regulamento): 15 min no futebol, 10 no futsal; futebol de praia tem DOIS intervalos (3 min
    // cada, entre os 3 períodos de 12 min). `intervalo: true` (`PeriodoTempo`/`SegmentoJogo`, novo)
    // marca-os como pausa, não tempo de jogo — o relógio derivado (`domain/relogio.ts`) já sabe
    // excluí-los da base do período seguinte, e o motor de avisos do Matchcenter (`jogos.ts`,
    // "primeiro"/"último período COM duração") já é imune a isto por construção (só olha à posição
    // no array, nunca a um id fixo — regra 4 do `CLAUDE.md`). Idempotente: só insere se o id do
    // intervalo ainda não existir na lista.
    id: '2026-08-16-intervalo-periodos',
    aplicar: async () => {
      async function inserirAntes(desportoId: string, idAntesDoQual: string, novoPeriodo: PeriodoTempo) {
        const desporto = await db.desportos.get(desportoId)
        if (!desporto) return
        if (desporto.estruturaTempo.periodos.some((p) => p.id === novoPeriodo.id)) return
        const indice = desporto.estruturaTempo.periodos.findIndex((p) => p.id === idAntesDoQual)
        const posicao = indice === -1 ? desporto.estruturaTempo.periodos.length : indice
        const periodos = [
          ...desporto.estruturaTempo.periodos.slice(0, posicao),
          novoPeriodo,
          ...desporto.estruturaTempo.periodos.slice(posicao),
        ]
        await db.desportos.update(desportoId, { estruturaTempo: { periodos } })
      }

      await inserirAntes('futebol', '2parte', { id: 'intervalo', etiqueta: 'Intervalo', duracaoMin: 15, intervalo: true })
      await inserirAntes('futsal', '2parte', { id: 'intervalo', etiqueta: 'Intervalo', duracaoMin: 10, intervalo: true })
      await inserirAntes('futebol-praia', '2periodo', { id: 'intervalo1', etiqueta: '1.º Intervalo', duracaoMin: 3, intervalo: true })
      await inserirAntes('futebol-praia', '3periodo', { id: 'intervalo2', etiqueta: '2.º Intervalo', duracaoMin: 3, intervalo: true })
    },
  },
]

export async function aplicarMigracoesSeed(): Promise<void> {
  const jaAplicadas = new Set((await db.seedMigracoesAplicadas.toCollection().primaryKeys()) as string[])
  for (const migracao of MIGRACOES) {
    if (jaAplicadas.has(migracao.id)) continue
    await migracao.aplicar()
    // `put`, não `add`: em desenvolvimento o StrictMode invoca o efeito de arranque duas vezes,
    // e duas chamadas concorrentes marcavam a mesma migração como aplicada ao mesmo tempo — `add`
    // rebentava com "Key already exists" na segunda escrita. Seguro fazer duas vezes seguidas
    // (mesmo em produção, onde isto nunca duplica) porque cada migração já é idempotente por
    // contrato (verifica se o alvo já tem a alteração antes de a aplicar).
    await db.seedMigracoesAplicadas.put({ id: migracao.id })
  }
}
