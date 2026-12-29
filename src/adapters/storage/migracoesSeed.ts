import { db } from './db'
import type { ItemVerificacao, PeriodoTempo } from '@/domain/desporto'
import { atribuirIdsBullets, type Slide } from '@/domain/guiao'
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
  {
    // Atualização dos campos obrigatórios da Liga 3 Placard e Liga BPI, a partir do documento
    // oficial mais recente — pedido do utilizador. "Ações de responsabilidade social" sai (só
    // usada aqui, elimina-se da biblioteca); "Ação de promoção de jogo" sai de AMBAS as
    // competições (duplicada com "Ações do clube", confirmado pelo utilizador — elimina-se da
    // biblioteca também). Entram na Liga 3 Placard: N.º de ARDs, Speaker, Sistema de som, Mascote
    // (já existentes na biblioteca, só faltava referenciá-los) e `confirmacaoPos: true` em "Ações
    // do clube"/"Ações da FPF" (conforme/problema/não ocorreu, pós-jogo — mecanismo já existente,
    // já usado pela Liga Placard Futsal). Dentro de linhas já existentes de `db.competicoes`
    // (semeadura por linha nunca atualiza linhas já existentes), por isso precisa desta migração.
    id: '2026-08-17-liga3-bpi-campos-boj',
    aplicar: async () => {
      const liga3 = await db.competicoes.get('liga-3-placard')
      if (liga3) {
        const semSaidas = liga3.camposObrigatorios.filter(
          (c) => c.campoRef !== 'acoes-responsabilidade-social' && c.campoRef !== 'acao-promocao-jogo',
        )
        const jaTemEntradas = semSaidas.some((c) => c.campoRef === 'num-ards')
        const camposFinais = jaTemEntradas
          ? semSaidas
          : [
              ...semSaidas,
              { campoRef: 'num-ards', momento: 'pre' as const },
              { campoRef: 'speaker', momento: 'pre' as const, tipo: 'sim-nao' as const },
              { campoRef: 'sistema-som', momento: 'pre' as const, tipo: 'sim-nao' as const },
              { campoRef: 'mascote', momento: 'pre' as const, tipo: 'sim-nao' as const },
              { campoRef: 'acoes-clube', momento: 'pre' as const, confirmacaoPos: true },
              { campoRef: 'acoes-fpf', momento: 'pre' as const, confirmacaoPos: true },
            ]
        if (camposFinais.length !== liga3.camposObrigatorios.length) {
          await db.competicoes.update('liga-3-placard', { camposObrigatorios: camposFinais })
        }
      }

      const bpi = await db.competicoes.get('liga-bpi')
      if (bpi) {
        const semAcaoPromocao = bpi.camposObrigatorios.filter((c) => c.campoRef !== 'acao-promocao-jogo')
        if (semAcaoPromocao.length !== bpi.camposObrigatorios.length) {
          await db.competicoes.update('liga-bpi', { camposObrigatorios: semAcaoPromocao })
        }
      }

      await db.campos.delete('acoes-responsabilidade-social')
      await db.campos.delete('acao-promocao-jogo')
    },
  },
  {
    // "Ações do clube"/"Ações da FPF" passam de `lista-repetivel` (só texto) a
    // `lista-repetivel-com-momento` (texto + antes/durante o intervalo/após o jogo por entrada) —
    // pedido do utilizador, para o BOJ da Liga 3 Placard distinguir quando cada ação aconteceu.
    // Ambos os campos já estavam semeados (`db.campos`, semeadura por linha nunca atualiza uma
    // linha já existente), por isso precisam da migração — mesmo padrão do ponto
    // `2026-08-09-tipo-campos-motivo-anexos`. Ao contrário desse ponto, aqui HÁ dados reais a
    // preservar (`db.valoresCampos` já gravados no formato antigo, `string[]`) — convertidos para
    // o novo formato (`{texto, momento: null}[]`), nunca perdidos: cada entrada já escrita fica só
    // sem momento escolhido (o delegado escolhe depois), mas o texto não desaparece.
    id: '2026-08-17-acoes-com-momento',
    aplicar: async () => {
      for (const campoId of ['acoes-clube', 'acoes-fpf']) {
        const campo = await db.campos.get(campoId)
        if (campo && campo.tipo !== 'lista-repetivel-com-momento') {
          await db.campos.update(campoId, { tipo: 'lista-repetivel-com-momento' })
        }

        // `campoId` não é um índice próprio de `valoresCampos` (só `id`/`jogoId`/`[jogoId+campoId]`)
        // — varre a tabela inteira e filtra em JS, nunca `.where('campoId')` (rebentava sempre com
        // "KeyPath campoId on object store valoresCampos is not indexed", reportado ao vivo).
        const valores = (await db.valoresCampos.toArray()).filter((v) => v.campoId === campoId)
        for (const v of valores) {
          if (!Array.isArray(v.valor) || v.valor.length === 0 || typeof v.valor[0] !== 'string') continue
          const convertido = (v.valor as string[]).map((texto) => ({ texto, momento: null }))
          await db.valoresCampos.update(v.id, { valor: convertido })
        }
      }
    },
  },
  {
    // "Ações do clube"/"Ações da FPF" também são campos obrigatórios da Liga BPI — confirmado pelo
    // utilizador ("a liga bpi também deve manter as ações do clube e da fpf, embora tenha sido
    // retirada a outra" — a outra é `acao-promocao-jogo`, já removida no ponto 242). Dentro de uma
    // linha já existente de `db.competicoes` (semeadura por linha nunca atualiza uma linha já
    // existente), por isso precisa desta migração. Idempotente: só acrescenta se ainda não lá
    // estiver.
    id: '2026-08-17-acoes-liga-bpi',
    aplicar: async () => {
      const bpi = await db.competicoes.get('liga-bpi')
      if (!bpi) return
      const jaTem = bpi.camposObrigatorios.some((c) => c.campoRef === 'acoes-clube')
      if (jaTem) return
      await db.competicoes.update('liga-bpi', {
        camposObrigatorios: [
          ...bpi.camposObrigatorios,
          { campoRef: 'acoes-clube', momento: 'pre' as const, confirmacaoPos: true },
          { campoRef: 'acoes-fpf', momento: 'pre' as const, confirmacaoPos: true },
        ],
      })
    },
  },
  {
    // Campos obrigatórios da Liga Next Gen, a partir do documento oficial (pontos 1-3 — "Danos" e
    // "Outros comentários" ficam de fora, confirmado pelo utilizador): "N.º de ARDs" (Segurança) e
    // "N.º de apanha-bolas" (Multibolas, quantos estiveram presentes) — ambos já existentes na
    // biblioteca. "Relvado — Condições do relvado" já estava coberto (`relvado-nivel-1`). Fica de
    // fora, por agora, "o clube implementou o protocolo multibolas (sim/não)" — sem campo
    // correspondente na biblioteca ainda, por decidir com o utilizador. Idempotente.
    id: '2026-08-17-liga-next-gen-campos',
    aplicar: async () => {
      const nextGen = await db.competicoes.get('liga-next-gen')
      if (!nextGen) return
      const jaTem = nextGen.camposObrigatorios.some((c) => c.campoRef === 'num-ards')
      if (jaTem) return
      await db.competicoes.update('liga-next-gen', {
        camposObrigatorios: [
          ...nextGen.camposObrigatorios,
          { campoRef: 'num-ards', momento: 'pre' as const },
          { campoRef: 'apanha-bolas', momento: 'pre' as const },
        ],
      })
    },
  },
  {
    // "Como foi o comportamento dos apanha-bolas (e protocolo multibolas...)" passa a ser TAMBÉM
    // campo obrigatório (Pós-jogo) da Liga Next Gen, além de continuar Procedimento universal para
    // as restantes competições — confirmado pelo utilizador, mesmo padrão de dupla aparição já
    // usado pelo `mvp` ("Receber SMS do MVP" universal + "MVP atribuído" campo da competição):
    // `resolverCampo` já garante que esta aparição via `camposObrigatorios` nunca herda
    // `universal: true` do campo base, por isso não precisa de nenhum código novo, só a
    // referência. Idempotente.
    id: '2026-08-18-comportamento-apanha-bolas-liga-next-gen',
    aplicar: async () => {
      const nextGen = await db.competicoes.get('liga-next-gen')
      if (!nextGen) return
      const jaTem = nextGen.camposObrigatorios.some((c) => c.campoRef === 'comportamento-apanha-bolas')
      if (jaTem) return
      await db.competicoes.update('liga-next-gen', {
        camposObrigatorios: [...nextGen.camposObrigatorios, { campoRef: 'comportamento-apanha-bolas', momento: 'pos' as const }],
      })
    },
  },
  {
    // Campos obrigatórios da Liga BPI, a partir do documento oficial — "Speaker"/"Sistema de
    // som"/"Mascote" (Match Day Experience) e "N.º de apanha-bolas"/"Como foi o comportamento dos
    // apanha-bolas" (Multibolas), mesmo padrão já aplicado à Liga 3 Placard/Liga Next Gen. Mais um
    // campo novo na biblioteca, `var-problemas-operacao` (`sim-nao-com-texto`, condicionado a "Jogo
    // com VAR" = sim — "Houve problemas de operação? [Sim/Não — se sim, descrever]", sem
    // correspondência com nenhum campo existente). Idempotente.
    id: '2026-08-18-liga-bpi-campos',
    aplicar: async () => {
      const bpi = await db.competicoes.get('liga-bpi')
      if (!bpi) return
      const jaTem = bpi.camposObrigatorios.some((c) => c.campoRef === 'speaker')
      if (jaTem) return
      await db.competicoes.update('liga-bpi', {
        camposObrigatorios: [
          ...bpi.camposObrigatorios,
          { campoRef: 'speaker', momento: 'pre' as const, tipo: 'sim-nao' as const },
          { campoRef: 'sistema-som', momento: 'pre' as const, tipo: 'sim-nao' as const },
          { campoRef: 'mascote', momento: 'pre' as const, tipo: 'sim-nao' as const },
          { campoRef: 'apanha-bolas', momento: 'pre' as const },
          { campoRef: 'comportamento-apanha-bolas', momento: 'pos' as const },
          { campoRef: 'var-problemas-operacao', momento: 'pos' as const },
        ],
      })
    },
  },
  {
    // Liga Placard (Futsal), a partir do documento oficial (pontos 1-3 — "Danos" e "Outros
    // comentários" ficam de fora, mesmo critério das outras competições). "Match Day Experience"
    // já estava coberto (`speaker`/`sistema-som`/`mascote`). Duas decisões confirmadas pelo
    // utilizador:
    // - "Ações" (ativação pré-jogo/intervalo): `acoes-promocionais` (lista simples, sem momento)
    //   sai, substituída por `acoes-clube`+`acoes-fpf` (com momento, mesmo tratamento das outras
    //   competições) — `acoes-promocionais` fica órfã (só era usada aqui), eliminada da biblioteca.
    // - "Convites" (zona reservada a convites — se sim, qual a instituição): não duplica o
    //   conceito de `zona-reservada-bilhetes` (só usado aqui) — o próprio campo é reaproveitado,
    //   `tipo` muda de `sim-nao` para `sim-nao-com-texto` e a etiqueta passa a "Zona reservada a
    //   convites". Não toca em `db.valoresCampos` já gravados (mesmo padrão do ponto
    //   `2026-08-09-tipo-campos-motivo-anexos`) — um `true`/`false` antigo não é conversível de
    //   forma significativa para `{estado, texto}`, o campo simplesmente volta a aparecer por
    //   responder, nunca rebenta.
    id: '2026-08-18-liga-placard-futsal-campos',
    aplicar: async () => {
      const zonaConvites = await db.campos.get('zona-reservada-bilhetes')
      if (zonaConvites && zonaConvites.tipo !== 'sim-nao-com-texto') {
        await db.campos.update('zona-reservada-bilhetes', { etiqueta: 'Zona reservada a convites', tipo: 'sim-nao-com-texto' })
      }

      const futsal = await db.competicoes.get('liga-placard-futsal')
      if (futsal) {
        const jaMigrado = futsal.camposObrigatorios.some((c) => c.campoRef === 'acoes-clube')
        if (!jaMigrado) {
          const semAcoesPromocionais = futsal.camposObrigatorios.filter((c) => c.campoRef !== 'acoes-promocionais')
          const comZonaAtualizada = semAcoesPromocionais.map((c) =>
            c.campoRef === 'zona-reservada-bilhetes' ? { campoRef: c.campoRef, momento: c.momento, descricao: 'Qual a instituição?' } : c,
          )
          await db.competicoes.update('liga-placard-futsal', {
            camposObrigatorios: [
              ...comZonaAtualizada,
              { campoRef: 'acoes-clube', momento: 'pre' as const, confirmacaoPos: true },
              { campoRef: 'acoes-fpf', momento: 'pre' as const, confirmacaoPos: true },
            ],
          })
        }
      }

      await db.campos.delete('acoes-promocionais')
    },
  },
  {
    // Reescrita do texto do bullet "Relembrar o lema 'Elevamos o Futebol'" nos três guiões — pedido
    // explícito do utilizador, com o texto novo já escrito por ele (negrito em "Respeito, ética,
    // valores e integridade" e em "Profissionalismo e fairplay", via `**...**`, novo suporte de
    // `TextoComEnfase.tsx`). Edição de conteúdo já existente — só `db.guioes` (o molde), nunca
    // `db.jogos`, mesma regra de sempre ("editar o guião original nunca altera jogos passados").
    // Só troca se a descrição ainda for exatamente a antiga (regra 7 do `CLAUDE.md` — nunca
    // sobrescrever uma edição já feita pelo utilizador em Configuração).
    id: '2026-08-19-lema-elevamos-futebol-negrito',
    aplicar: async () => {
      const descricaoAntiga =
        'Objetivo: promover respeito e reforçar os valores de ética e integridade. Todos da organização temos um papel fundamental. Apelo: ao compromisso e fairplay no cumprimento das vossas funções para valorizarmos Futebol, Futsal e Futebol Praia'
      const descricaoNova = 'Como podemos elevar o futebol? **Respeito, ética, valores e integridade**.\nApelo: **Profissionalismo e fairplay** no cumprimento das funções'

      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (!guiao) continue
        const bullet = guiao.slides.flatMap((s) => s.bullets).find((b) => b.texto === 'Relembrar o lema "Elevamos o Futebol"')
        if (!bullet || bullet.descricao !== descricaoAntiga) continue
        bullet.descricao = descricaoNova
        await db.guioes.update(guiaoId, { slides: guiao.slides })
      }
    },
  },
  {
    // Automação do bloco "Informações Gerais" do BOJ (pedido do utilizador). Duas alterações:
    // (1) "Ligação à Internet — Sala de Delegado" ganha o terceiro estado "Não utilizado", tal como
    // "Ecrã Gigante" já tinha (`sim-nao` → `sim-nao-naoutilizado`) — os dois tipos guardam o valor
    // de formas incompatíveis (`sim-nao`: `boolean`; `sim-nao-naoutilizado`: `'sim'|'nao'|'nao-
    // utilizado'`), por isso os `db.valoresCampos` já gravados no formato antigo são convertidos
    // (`true`→`'sim'`, `false`→`'nao'`) — mapeamento direto e sem perda, ao contrário do ponto
    // `2026-08-18-liga-placard-futsal-campos` (zona-reservada-bilhetes), onde não havia
    // correspondência 1:1 possível. (2) Ordem de `camposReferenciados` de "Informações Gerais"
    // ajustada para a ordem pedida (Transmissão antes de Ecrã Gigante) — só troca se ainda for
    // exatamente a ordem antiga (regra 7 do `CLAUDE.md`, nunca sobrescrever uma edição já feita em
    // Configuração).
    id: '2026-08-20-internet-nao-utilizado',
    aplicar: async () => {
      const internet = await db.campos.get('internet')
      if (internet && internet.tipo !== 'sim-nao-naoutilizado') {
        await db.campos.update('internet', { tipo: 'sim-nao-naoutilizado' })
      }

      const valores = (await db.valoresCampos.toArray()).filter((v) => v.campoId === 'internet')
      for (const v of valores) {
        if (typeof v.valor !== 'boolean') continue
        await db.valoresCampos.update(v.id, { valor: v.valor ? 'sim' : 'nao' })
      }

      const config = await db.configuracoesRelatorio.get('boletim-organizacao-jogo')
      if (config) {
        const dados = config.dadosFicheiro as { seccoes: { id: string; camposReferenciados?: string[] }[] }
        const secao = dados.seccoes.find((s) => s.id === 'informacoes-gerais')
        const ordemAntiga = ['assistencia', 'receita-bruta', 'lotacao-esgotada', 'ecra-gigante', 'transmissao', 'internet']
        if (secao && JSON.stringify(secao.camposReferenciados) === JSON.stringify(ordemAntiga)) {
          secao.camposReferenciados = ['assistencia', 'receita-bruta', 'lotacao-esgotada', 'transmissao', 'ecra-gigante', 'internet']
          await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: dados })
        }
      }
    },
  },
  {
    // "Informações Gerais" do BOJ: Assistência passa a dois bullets separados — "Assistência" (só o
    // total) e "Assistência de Adeptos Visitantes" (pedido do utilizador: "são mesmo 2 campos
    // separados, apenas para o BOJ" — o `Campo` `assistencia` em si mantém-se um só, só a referência
    // dentro da secção do BOJ passa a apontar para os dois sub-valores separadamente, via
    // `ReferenciaPlaceholder` com `subCampo`, ver `domain/boletim.ts`/`geracaoBoj.ts`). Substitui a
    // entrada simples `'assistencia'` (onde quer que esteja no array — independente de já ter
    // passado ou não pela reordenação do ponto `2026-08-20-internet-nao-utilizado`) pelas duas
    // entradas compostas, na mesma posição — idempotente (nada a fazer se já não houver nenhuma
    // entrada simples `'assistencia'`).
    id: '2026-08-20-assistencia-dois-bullets',
    aplicar: async () => {
      const config = await db.configuracoesRelatorio.get('boletim-organizacao-jogo')
      if (!config) return
      const dados = config.dadosFicheiro as {
        seccoes: { id: string; camposReferenciados?: (string | { campoId: string; subCampo?: string; etiqueta?: string })[] }[]
      }
      const secao = dados.seccoes.find((s) => s.id === 'informacoes-gerais')
      const indice = secao?.camposReferenciados?.findIndex((r) => r === 'assistencia') ?? -1
      if (!secao || indice === -1) return

      secao.camposReferenciados!.splice(
        indice,
        1,
        { campoId: 'assistencia', subCampo: 'total', etiqueta: 'Assistência' },
        { campoId: 'assistencia', subCampo: 'visitantes', etiqueta: 'Assistência de Adeptos Visitantes' },
      )
      await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: dados })
    },
  },
  {
    // Automação do bloco "Condições do Relvado/Piso" do BOJ (pedido do utilizador, especificação
    // campo a campo). Duas alterações a `alimentadoPor`/`camposReferenciados` desta secção:
    // (1) a verificação da superfície de jogo (relvado/pavimento/areia) e "Zona de aquecimento
    // demarcada" passam a `sempreMostrar: true` — antes só apareciam quando havia anomalia, agora
    // aparecem sempre (OK ou Anomalia), "se eu repetir informações, filtra" já é garantido pelo
    // mecanismo de `idsVerificacaoReclamados` existente (nunca duplica com `verificacoesRestantes`).
    // (2) `camposReferenciados` novo neste tipo de secção (`domain/boletim.ts`) traz Relvado Nível 1
    // (só futebol — nunca respondido nos outros desportos), Piso limpo e Piso FPF/Linha LED (só
    // futsal), Rega/Rega com descrição (futebol e futebol de praia, campos diferentes com a mesma
    // etiqueta "Rega") — todos "só se respondidos", nunca por-desporto no código (regra 4 do
    // `CLAUDE.md`). "Redes das balizas" muda de posição (era `verificacoesRestantes` em "Condições
    // do Estádio/Pavilhão", passa a `verificacoesPorItens` aqui, sempre só se anomalia) — pedido
    // explícito do utilizador ("em segundo... redes das balizas").
    id: '2026-08-20-condicoes-relvado-automatico',
    aplicar: async () => {
      const config = await db.configuracoesRelatorio.get('boletim-organizacao-jogo')
      if (!config) return
      const dados = config.dadosFicheiro as {
        seccoes: {
          id: string
          alimentadoPor?: { tipo: string; papel?: string; itens?: string[]; sempreMostrar?: boolean }[]
          camposReferenciados?: (string | { campoId: string; subCampo?: string; etiqueta?: string })[]
        }[]
      }
      const secao = dados.seccoes.find((s) => s.id === 'condicoes-relvado')
      const antigo = ['verificacaoPorPapel', 'pontosValidar', 'registosBoj']
      const jaMigrado = !secao?.alimentadoPor || JSON.stringify(secao.alimentadoPor.map((o) => o.tipo)) !== JSON.stringify(antigo)
      if (!secao || jaMigrado) return

      secao.alimentadoPor = [
        { tipo: 'verificacaoPorPapel', papel: 'superficie-jogo', sempreMostrar: true },
        { tipo: 'verificacoesPorItens', itens: ['zona-aquecimento'], sempreMostrar: true },
        { tipo: 'camposReferenciados' },
        { tipo: 'verificacoesPorItens', itens: ['redes-balizas'] },
        { tipo: 'pontosValidar' },
        { tipo: 'registosBoj' },
      ]
      secao.camposReferenciados = ['relvado-nivel-1', 'limpeza-piso', 'estado-piso-fpf', 'rega', 'rega-sim-nao']
      await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: dados })
    },
  },
  {
    // Automação do bloco "Condições do Estádio/Pavilhão" do BOJ (pedido do utilizador). Todos os
    // itens de verificação que o utilizador listou (zona de estacionamento, lugar do observador,
    // sala do delegado/observador, balneários, sala de controlo antidoping, posto médico,
    // desfibrilhador, bancos, cabine do 4.º árbitro, ruído visual, placa de substituição, portões de
    // emergência) já entravam automaticamente por `verificacoesRestantes` (só se anomalia, "tudo o
    // que não foi reclamado por outra secção mais específica") — nada a mudar aí, incluindo os que só
    // existem no catálogo de alguns desportos (placa de substituição só em futebol; os restantes em
    // todos), que já ficam de fora sozinhos quando o desporto não os tem. A única adição real é
    // "Iluminação" (`Campo` `iluminacao`, `sim-nao-com-texto`) — nunca antes referenciado no BOJ —
    // via `camposReferenciados` (mesmo mecanismo do ponto `2026-08-20-condicoes-relvado-automatico`),
    // com `apenasSeSim: true` (novo em `ReferenciaCampoBoj`, `domain/boletim.ts`): só entra linha
    // quando a resposta foi "Sim" — pedido do utilizador ("se foi ligada (sim) e com descrição"),
    // "Não" não é facto a reportar.
    id: '2026-08-20-condicoes-estadio-iluminacao',
    aplicar: async () => {
      const config = await db.configuracoesRelatorio.get('boletim-organizacao-jogo')
      if (!config) return
      const dados = config.dadosFicheiro as {
        seccoes: {
          id: string
          alimentadoPor?: { tipo: string }[]
          camposReferenciados?: (string | { campoId: string; subCampo?: string; etiqueta?: string; apenasSeSim?: boolean })[]
        }[]
      }
      const secao = dados.seccoes.find((s) => s.id === 'condicoes-estadio')
      const antigo = ['verificacoesRestantes', 'pontosValidar', 'registosBoj']
      const jaMigrado = !secao?.alimentadoPor || JSON.stringify(secao.alimentadoPor.map((o) => o.tipo)) !== JSON.stringify(antigo)
      if (!secao || jaMigrado) return

      secao.alimentadoPor = [{ tipo: 'verificacoesRestantes' }, { tipo: 'camposReferenciados' }, { tipo: 'pontosValidar' }, { tipo: 'registosBoj' }]
      secao.camposReferenciados = [{ campoId: 'iluminacao', apenasSeSim: true }]
      await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: dados })
    },
  },
  {
    // "Preparação do jogo — Equipa Visitada": acrescenta a condição "Protocolo multibolas" (pedido
    // do utilizador) — "N.º de apanha-bolas" e "Como foi o comportamento dos apanha-bolas" já
    // estavam corretos (mostram-se sempre, com ou sem problemas — `sim-nao-com-numero`/
    // `correu-com-texto` já não filtram por bom/mau resultado), só faltava mesmo a condição, nunca
    // antes referenciada nesta secção. Só existe (`CondicaoJogo`) em jogos de futebol — o guião de
    // futsal/futebol de praia nunca a pergunta — por isso "apenas no futebol" já é garantido pela
    // regra "só entra o que foi respondido", sem nenhum `if` de desporto no código.
    id: '2026-08-20-preparacao-jogo-protocolo-multibolas',
    aplicar: async () => {
      const config = await db.configuracoesRelatorio.get('boletim-organizacao-jogo')
      if (!config) return
      const dados = config.dadosFicheiro as {
        seccoes: {
          id: string
          tipo: string
          subseccoes?: { id: string; condicoesReferenciadas?: { condicaoId: string; etiqueta: string }[] }[]
        }[]
      }
      const organizacao = dados.seccoes.find((s) => s.id === 'organizacao')
      const secao = organizacao?.subseccoes?.find((s) => s.id === 'preparacao-jogo')
      if (!secao || secao.condicoesReferenciadas?.some((c) => c.condicaoId === 'protocolo-multibolas')) return

      secao.condicoesReferenciadas = [{ condicaoId: 'protocolo-multibolas', etiqueta: 'Protocolo multibolas' }, ...(secao.condicoesReferenciadas ?? [])]
      await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: dados })
    },
  },
  {
    // "Portiredes presentes e bem colocados" ganha `competicoes: ['liga-3-placard']` (pedido do
    // utilizador — "só na competição liga 3"), mesmo padrão de `peanha`/`bandeirolas-competicao`
    // (ponto `2026-08-07-peanha-bandeirolas`), que já tinham essa restrição. Sem isto, o item
    // continuava a aparecer no checklist de Pré-jogo (e por isso, potencialmente, no BOJ) de
    // qualquer competição de futebol com transmissão televisiva, não só a Liga 3 Placard.
    id: '2026-08-20-porta-redes-so-liga-3',
    aplicar: async () => {
      const futebol = await db.desportos.get('futebol')
      if (!futebol) return
      const item = futebol.catalogoVerificacoes.find((i) => i.id === 'porta-redes')
      if (!item || item.competicoes) return
      const catalogoAtualizado = futebol.catalogoVerificacoes.map((i) => (i.id === 'porta-redes' ? { ...i, competicoes: ['liga-3-placard'] } : i))
      await db.desportos.update('futebol', { catalogoVerificacoes: catalogoAtualizado })
    },
  },
  {
    // Mais automação de "Preparação do jogo — Equipa Visitada" (pedido do utilizador): existência de
    // peanha/bandeirolas da competição/portirredes (verificações, só se anomalia — já só existem no
    // catálogo de futebol e, peanha/bandeirolas, só na Liga 3 Placard) e "Pedir troféu" (campo,
    // `entregue-com-texto`), este só quando NÃO foi entregue (`apenasSeNao`, novo em
    // `ReferenciaCampoBoj`) e só nas competições Liga 3 Placard/Liga BPI (`competicoes`, novo
    // também) — universal e condicionado só pelo MVP, por isso precisa mesmo da restrição explícita
    // de competição aqui, ao contrário dos outros campos desta secção. `verificacoesReferenciadas`
    // é novo em `SeccaoTextoLivre` (`domain/boletim.ts`) — antes só secções `agregada` podiam
    // referenciar verificações.
    id: '2026-08-20-preparacao-jogo-peanha-bandeirolas-trofeu',
    aplicar: async () => {
      const config = await db.configuracoesRelatorio.get('boletim-organizacao-jogo')
      if (!config) return
      const dados = config.dadosFicheiro as {
        seccoes: {
          id: string
          subseccoes?: {
            id: string
            camposReferenciados?: (string | { campoId: string; apenasSeNao?: boolean; competicoes?: string[] })[]
            verificacoesReferenciadas?: string[]
          }[]
        }[]
      }
      const organizacao = dados.seccoes.find((s) => s.id === 'organizacao')
      const secao = organizacao?.subseccoes?.find((s) => s.id === 'preparacao-jogo')
      if (!secao || secao.verificacoesReferenciadas) return

      secao.camposReferenciados = [
        ...(secao.camposReferenciados ?? []),
        { campoId: 'pedir-trofeu', apenasSeNao: true, competicoes: ['liga-3-placard', 'liga-bpi'] },
      ]
      secao.verificacoesReferenciadas = ['peanha', 'bandeirolas-competicao', 'porta-redes']
      await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: dados })
    },
  },
  {
    // Correção pedida pelo utilizador: "Ações promocionais do clube — final" (futsal/futebol de
    // praia) tinha a etiqueta errada desde que o campo foi criado — a segunda captura de ações do
    // clube é sempre AO INTERVALO, nunca depois do jogo ("deve ter sido um erro ao criar os
    // campos"). Só a etiqueta muda — o id (`acoes-clube-final`) e os dados já gravados mantêm-se tal
    // e qual, nada a migrar em `db.valoresCampos`.
    id: '2026-08-20-acoes-clube-final-etiqueta-intervalo',
    aplicar: async () => {
      const campo = await db.campos.get('acoes-clube-final')
      if (!campo || campo.etiqueta !== 'Ações promocionais do clube — final') return
      await db.campos.update('acoes-clube-final', { etiqueta: 'Ações promocionais do clube — ao intervalo' })
    },
  },
  {
    // Automação do bloco "Organização da imprensa — Equipa Visitada" (pedido do utilizador) —
    // sempre visíveis, com ou sem problemas: existência de ações promocionais (condição), Ações do
    // clube (futebol: `acoes-clube`, já com momento antes/intervalo por entrada; futsal/futebol de
    // praia: `acoes-clube-antes`/`acoes-clube-final`, dois campos separados) e Ações da FPF
    // (`acoes-fpf`, partilhado pelos três desportos) — cada um só aparece se respondido, nunca por
    // `if` de desporto (regra 4 do `CLAUDE.md`): um jogo de futebol nunca responde
    // `acoes-clube-antes`/`acoes-clube-final`, e vice-versa.
    id: '2026-08-20-organizacao-imprensa-acoes',
    aplicar: async () => {
      const config = await db.configuracoesRelatorio.get('boletim-organizacao-jogo')
      if (!config) return
      const dados = config.dadosFicheiro as {
        seccoes: {
          id: string
          subseccoes?: {
            id: string
            condicoesReferenciadas?: { condicaoId: string; etiqueta: string }[]
            camposReferenciados?: string[]
          }[]
        }[]
      }
      const organizacao = dados.seccoes.find((s) => s.id === 'organizacao')
      const secao = organizacao?.subseccoes?.find((s) => s.id === 'organizacao-imprensa')
      if (!secao || secao.camposReferenciados?.includes('acoes-fpf')) return

      secao.condicoesReferenciadas = [
        ...(secao.condicoesReferenciadas ?? []),
        { condicaoId: 'acoes-promocionais', etiqueta: 'Existência de ações promocionais' },
      ]
      secao.camposReferenciados = [...(secao.camposReferenciados ?? []), 'acoes-clube', 'acoes-clube-antes', 'acoes-clube-final', 'acoes-fpf']
      await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: dados })
    },
  },
  {
    // Mais campos em "Organização da imprensa — Equipa Visitada" (pedido do utilizador), desta vez
    // só se anomalia: existência de backdrop da flash interview (só existe como `Verificacao`
    // quando a condição "Media" é sim — "apenas se existir media e flash interview" já garantido
    // sem `if` de desporto nenhum) e fotógrafos/repórteres/operadores de TV credenciados e com
    // coletes. Ambas movidas do catch-all `verificacoesRestantes` de "Condições do Estádio/Pavilhão"
    // para aqui — excluídas de lá automaticamente por `idsVerificacaoReclamados`, nunca duplicadas.
    id: '2026-08-20-organizacao-imprensa-backdrop-fotografos',
    aplicar: async () => {
      const config = await db.configuracoesRelatorio.get('boletim-organizacao-jogo')
      if (!config) return
      const dados = config.dadosFicheiro as {
        seccoes: { id: string; subseccoes?: { id: string; verificacoesReferenciadas?: string[] }[] }[]
      }
      const organizacao = dados.seccoes.find((s) => s.id === 'organizacao')
      const secao = organizacao?.subseccoes?.find((s) => s.id === 'organizacao-imprensa')
      if (!secao || secao.verificacoesReferenciadas) return

      secao.verificacoesReferenciadas = ['backdrop-flash', 'fotografos-reporteres-tv']
      await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: dados })
    },
  },
  {
    // "Presença de marcas concorrentes com as marcas dos patrocinadores" (pedido do utilizador):
    // os 4 itens (túnel, bancos de suplentes, 1.ª/2.ª linha de bancadas) passam a `sempreMostrar:
    // true` — antes só apareciam quando havia anomalia. Novo `rotuloOk` (`domain/boletim.ts`,
    // `geracaoBoj.ts`) porque, ao contrário da superfície de jogo (ponto `2026-08-20-condicoes-
    // relvado-automatico`, onde "OK" é "Excelente"), aqui é uma verificação de presença/ausência —
    // "Não" quando não há marcas concorrentes, nunca "Excelente".
    id: '2026-08-21-marcas-concorrentes-sempre',
    aplicar: async () => {
      const config = await db.configuracoesRelatorio.get('boletim-organizacao-jogo')
      if (!config) return
      const dados = config.dadosFicheiro as {
        seccoes: {
          id: string
          subseccoes?: { id: string; alimentadoPor?: { tipo: string; itens?: string[]; sempreMostrar?: boolean; rotuloOk?: string }[] }[]
        }[]
      }
      const organizacaoComercial = dados.seccoes.find((s) => s.id === 'organizacao-comercial')
      const secao = organizacaoComercial?.subseccoes?.find((s) => s.id === 'marcas-concorrentes')
      const origem = secao?.alimentadoPor?.find((o) => o.tipo === 'verificacoesPorItens')
      if (!origem || origem.sempreMostrar) return

      origem.sempreMostrar = true
      origem.rotuloOk = 'Não'
      await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: dados })
    },
  },
  {
    // "Publicidade das competições" (1.ª linha, flash, conferência de imprensa, zona mista) — pedido
    // do utilizador: aparece sempre, "Sim" quando OK (ao contrário de "Marcas concorrentes", aqui
    // "OK" é presença correta da publicidade, não ausência — `rotuloOk: 'Sim'`). Também: se alguma
    // vez existir uma nota associada a uma verificação "OK" (hoje o checklist só permite nota em
    // anomalia, mas o motor já suporta), essa nota substitui "Sim"/"Não" — `linhaVerificacao`
    // generalizada (`geracaoBoj.ts`) para todas as secções com `sempreMostrar`, não só esta.
    id: '2026-08-21-publicidade-competicoes-sempre',
    aplicar: async () => {
      const config = await db.configuracoesRelatorio.get('boletim-organizacao-jogo')
      if (!config) return
      const dados = config.dadosFicheiro as {
        seccoes: {
          id: string
          subseccoes?: { id: string; alimentadoPor?: { tipo: string; itens?: string[]; sempreMostrar?: boolean; rotuloOk?: string }[] }[]
        }[]
      }
      const organizacaoComercial = dados.seccoes.find((s) => s.id === 'organizacao-comercial')
      const secao = organizacaoComercial?.subseccoes?.find((s) => s.id === 'publicidade-competicoes')
      const origem = secao?.alimentadoPor?.find((o) => o.tipo === 'verificacoesPorItens')
      if (!origem || origem.sempreMostrar) return

      origem.sempreMostrar = true
      origem.rotuloOk = 'Sim'
      await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: dados })
    },
  },
  {
    // Template numerado oficial "BOJ PADRÃO – INFORMAÇÃO A INCLUIR" da Liga 3 Placard para "Outros
    // comentários" — pedido do utilizador, a partir de 2 fotos do documento oficial da FPF: 8
    // cabeçalhos fixos (Presenças, MVP, Ranking Puro Futebol, Segurança, Ações, Match Day Experience,
    // Danos, Outros comentários), nunca mais bullet points de topo além destes — só sub-linhas X.Y
    // dentro de "Danos"/"Outros comentários" (`ItemNumeradoBoj.aceitaExtras`, `domain/boletim.ts`).
    // Substitui por inteiro `blocos`/`informacoesAdicionais` para esta competição
    // (`gerarOutrosComentarios`, `domain/geracaoBoj.ts`). Também aponta `diretor-imprensa`/
    // `acoes-clube`, já referenciados em "Organização da imprensa", para "Ver Outros comentários"
    // nesta competição — mesma informação, sem duplicar (pedido do utilizador: "dá-se primazia aos
    // campos da competição... para não repetir, aponta sempre dos outros blocos para este").
    id: '2026-08-21-outros-comentarios-numerado-liga-3',
    aplicar: async () => {
      const config = await db.configuracoesRelatorio.get('boletim-organizacao-jogo')
      if (!config) return
      const dados = config.dadosFicheiro as {
        seccoes: { id: string; subseccoes?: { id: string; camposReferenciados?: unknown[] }[] }[]
        outrosComentarios: { templateNumerado?: unknown[] }
      }
      if (dados.outrosComentarios.templateNumerado) return

      dados.outrosComentarios.templateNumerado = (bojSeed as unknown as typeof dados).outrosComentarios.templateNumerado

      const organizacao = dados.seccoes.find((s) => s.id === 'organizacao')
      const organizacaoImprensa = organizacao?.subseccoes?.find((s) => s.id === 'organizacao-imprensa')
      if (organizacaoImprensa?.camposReferenciados) {
        organizacaoImprensa.camposReferenciados = organizacaoImprensa.camposReferenciados.map((ref) => {
          if (ref === 'diretor-imprensa') return { campoId: 'diretor-imprensa', verEm: { competicoes: ['liga-3-placard'], bloco: 'Outros comentários' } }
          if (ref === 'acoes-clube') return { campoId: 'acoes-clube', verEm: { competicoes: ['liga-3-placard'], bloco: 'Outros comentários' } }
          return ref
        })
      }

      await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: dados })
    },
  },
  {
    // Template numerado oficial "BOJ PADRÃO – INFORMAÇÃO A INCLUIR" da Liga BPI para "Outros
    // comentários" — pedido do utilizador, a partir de 2 fotos do documento oficial da FPF: mesma
    // ideia da Liga 3 (ponto anterior), mas com "VAR" e "Multibolas" em vez de "Ranking Puro Futebol"
    // e "Segurança" (que só existem no template da Liga 3). Estende o `verEm` de `diretor-imprensa`/
    // `acoes-clube` (já apontado para "Outros comentários" na Liga 3) para também cobrir a Liga BPI, e
    // acrescenta `verEm` a `protocolo-multibolas` (condição, "Preparação do jogo")/`apanha-bolas`
    // (campo, idem) — repetidos no item "Multibolas" do template, mesma regra de deduplicação.
    id: '2026-08-21-outros-comentarios-numerado-liga-bpi',
    aplicar: async () => {
      const config = await db.configuracoesRelatorio.get('boletim-organizacao-jogo')
      if (!config) return
      const dados = config.dadosFicheiro as {
        seccoes: {
          id: string
          subseccoes?: {
            id: string
            camposReferenciados?: (string | { campoId: string; verEm?: { competicoes: string[] } })[]
            condicoesReferenciadas?: { condicaoId: string; etiqueta: string; verEm?: { competicoes: string[] } }[]
          }[]
        }[]
        outrosComentarios: { templateNumerado?: { competicoes: string[] }[] }
      }
      if (dados.outrosComentarios.templateNumerado?.some((t) => t.competicoes.includes('liga-bpi'))) return

      const templateLigaBpi = (bojSeed as unknown as typeof dados).outrosComentarios.templateNumerado?.find((t) =>
        t.competicoes.includes('liga-bpi'),
      )
      if (templateLigaBpi) dados.outrosComentarios.templateNumerado = [...(dados.outrosComentarios.templateNumerado ?? []), templateLigaBpi]

      const organizacao = dados.seccoes.find((s) => s.id === 'organizacao')
      const preparacaoJogo = organizacao?.subseccoes?.find((s) => s.id === 'preparacao-jogo')
      const organizacaoImprensa = organizacao?.subseccoes?.find((s) => s.id === 'organizacao-imprensa')

      if (organizacaoImprensa?.camposReferenciados) {
        organizacaoImprensa.camposReferenciados = organizacaoImprensa.camposReferenciados.map((ref) => {
          if (typeof ref !== 'string' && (ref.campoId === 'diretor-imprensa' || ref.campoId === 'acoes-clube') && ref.verEm) {
            if (!ref.verEm.competicoes.includes('liga-bpi')) ref.verEm.competicoes.push('liga-bpi')
          }
          return ref
        })
      }

      if (preparacaoJogo) {
        if (preparacaoJogo.condicoesReferenciadas) {
          preparacaoJogo.condicoesReferenciadas = preparacaoJogo.condicoesReferenciadas.map((ref) =>
            ref.condicaoId === 'protocolo-multibolas' && !ref.verEm
              ? { ...ref, verEm: { competicoes: ['liga-bpi'], bloco: 'Outros comentários' } }
              : ref,
          )
        }
        if (preparacaoJogo.camposReferenciados) {
          preparacaoJogo.camposReferenciados = preparacaoJogo.camposReferenciados.map((ref) =>
            ref === 'apanha-bolas' ? { campoId: 'apanha-bolas', verEm: { competicoes: ['liga-bpi'], bloco: 'Outros comentários' } } : ref,
          )
        }
      }

      await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: dados })
    },
  },
  {
    // Template numerado oficial "BOJ PADRÃO – INFORMAÇÃO A INCLUIR" da Liga Next Gen para "Outros
    // comentários" — pedido do utilizador, a partir de uma foto do documento oficial da FPF: só 5
    // cabeçalhos (bem mais curto que Liga 3/BPI) — Relvado, Segurança, Multibolas, Danos, Outros
    // comentários. "Relvado" é a novidade: primeira vez que um item do template numerado usa uma
    // verificação (não campo/condição) — reaproveita a mesma verificação "Relvado e marcações"
    // (papel `superficie-jogo`) já usada em "Condições do Relvado/Piso", generalizando `verEm` (até
    // agora só em `ReferenciaCampoBoj`/`ReferenciaCondicaoBoj`) também a
    // `OrigemAgregadaBoj.verificacaoPorPapel`/`ItemNumeradoBoj.verificacaoPorPapel`. "Segurança"/
    // "Multibolas" reaproveitam exatamente os mesmos campos da Liga BPI (`num-ards`/
    // `protocolo-multibolas`/`apanha-bolas`) — o `verEm` desses dois últimos, já existente para a
    // Liga BPI, estende-se também à Liga Next Gen.
    id: '2026-08-21-outros-comentarios-numerado-liga-next-gen',
    aplicar: async () => {
      const config = await db.configuracoesRelatorio.get('boletim-organizacao-jogo')
      if (!config) return
      const dados = config.dadosFicheiro as {
        seccoes: {
          id: string
          alimentadoPor?: { tipo: string; papel?: string; verEm?: { competicoes: string[]; bloco: string } }[]
          subseccoes?: {
            id: string
            camposReferenciados?: (string | { campoId: string; verEm?: { competicoes: string[]; bloco: string } })[]
            condicoesReferenciadas?: { condicaoId: string; etiqueta: string; verEm?: { competicoes: string[]; bloco: string } }[]
          }[]
        }[]
        outrosComentarios: { templateNumerado?: { competicoes: string[] }[] }
      }
      if (dados.outrosComentarios.templateNumerado?.some((t) => t.competicoes.includes('liga-next-gen'))) return

      const templateLigaNextGen = (bojSeed as unknown as typeof dados).outrosComentarios.templateNumerado?.find((t) =>
        t.competicoes.includes('liga-next-gen'),
      )
      if (templateLigaNextGen) dados.outrosComentarios.templateNumerado = [...(dados.outrosComentarios.templateNumerado ?? []), templateLigaNextGen]

      const condicoesRelvado = dados.seccoes.find((s) => s.id === 'condicoes-relvado')
      const origemSuperficie = condicoesRelvado?.alimentadoPor?.find((o) => o.tipo === 'verificacaoPorPapel' && o.papel === 'superficie-jogo')
      if (origemSuperficie && !origemSuperficie.verEm) origemSuperficie.verEm = { competicoes: ['liga-next-gen'], bloco: 'Outros comentários' }

      const organizacao = dados.seccoes.find((s) => s.id === 'organizacao')
      const preparacaoJogo = organizacao?.subseccoes?.find((s) => s.id === 'preparacao-jogo')
      if (preparacaoJogo) {
        if (preparacaoJogo.condicoesReferenciadas) {
          preparacaoJogo.condicoesReferenciadas = preparacaoJogo.condicoesReferenciadas.map((ref) => {
            if (ref.condicaoId === 'protocolo-multibolas') {
              if (!ref.verEm) ref.verEm = { competicoes: ['liga-next-gen'], bloco: 'Outros comentários' }
              else if (!ref.verEm.competicoes.includes('liga-next-gen')) ref.verEm.competicoes.push('liga-next-gen')
            }
            return ref
          })
        }
        if (preparacaoJogo.camposReferenciados) {
          preparacaoJogo.camposReferenciados = preparacaoJogo.camposReferenciados.map((ref) => {
            if (typeof ref === 'string' && ref === 'apanha-bolas') {
              return { campoId: 'apanha-bolas', verEm: { competicoes: ['liga-next-gen'], bloco: 'Outros comentários' } }
            }
            if (typeof ref !== 'string' && ref.campoId === 'apanha-bolas' && ref.verEm && !ref.verEm.competicoes.includes('liga-next-gen')) {
              ref.verEm.competicoes.push('liga-next-gen')
            }
            return ref
          })
        }
      }

      await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: dados })
    },
  },
  {
    // Template numerado oficial "BOJ PADRÃO – INFORMAÇÃO A INCLUIR" da Liga Placard (Futsal) para
    // "Outros comentários" — pedido do utilizador, a partir de 2 fotos do documento oficial da FPF:
    // 5 cabeçalhos — Ações, Convites, Match Day Experience, Danos, Outros comentários. "Ações" e
    // "Match Day Experience" reaproveitam os mesmos campos já usados nas outras competições, mas com
    // os campos de futsal ("Ações do clube — antes"/"— ao intervalo", 2 campos separados,
    // `acoes-clube-antes`/`acoes-clube-final`, não o `acoes-clube` único do futebol). "Convites" é um
    // cabeçalho novo — mapeado para `zona-reservada-bilhetes` (`sim-nao-com-texto`, já existente,
    // "Zona reservada a convites"/"Qual a instituição"). Estende o `verEm` de `acoes-clube-antes`/
    // `acoes-clube-final` (já referenciados em "Organização da imprensa", sem `verEm` ainda) para
    // apontar "Ver Outros comentários" só na Liga Placard (Futsal).
    id: '2026-08-21-outros-comentarios-numerado-liga-placard-futsal',
    aplicar: async () => {
      const config = await db.configuracoesRelatorio.get('boletim-organizacao-jogo')
      if (!config) return
      const dados = config.dadosFicheiro as {
        seccoes: {
          id: string
          subseccoes?: {
            id: string
            camposReferenciados?: (string | { campoId: string; verEm?: { competicoes: string[]; bloco: string } })[]
          }[]
        }[]
        outrosComentarios: { templateNumerado?: { competicoes: string[] }[] }
      }
      if (dados.outrosComentarios.templateNumerado?.some((t) => t.competicoes.includes('liga-placard-futsal'))) return

      const templateLigaPlacardFutsal = (bojSeed as unknown as typeof dados).outrosComentarios.templateNumerado?.find((t) =>
        t.competicoes.includes('liga-placard-futsal'),
      )
      if (templateLigaPlacardFutsal) {
        dados.outrosComentarios.templateNumerado = [...(dados.outrosComentarios.templateNumerado ?? []), templateLigaPlacardFutsal]
      }

      const organizacao = dados.seccoes.find((s) => s.id === 'organizacao')
      const organizacaoImprensa = organizacao?.subseccoes?.find((s) => s.id === 'organizacao-imprensa')
      if (organizacaoImprensa?.camposReferenciados) {
        organizacaoImprensa.camposReferenciados = organizacaoImprensa.camposReferenciados.map((ref) => {
          if (typeof ref === 'string' && (ref === 'acoes-clube-antes' || ref === 'acoes-clube-final')) {
            return { campoId: ref, verEm: { competicoes: ['liga-placard-futsal'], bloco: 'Outros comentários' } }
          }
          if (
            typeof ref !== 'string' &&
            (ref.campoId === 'acoes-clube-antes' || ref.campoId === 'acoes-clube-final') &&
            ref.verEm &&
            !ref.verEm.competicoes.includes('liga-placard-futsal')
          ) {
            ref.verEm.competicoes.push('liga-placard-futsal')
          }
          return ref
        })
      }

      await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: dados })
    },
  },
  {
    // Template numerado da Liga Feminina Placard (futsal) para "Outros comentários" — pedido do
    // utilizador, descrito de viva voz (sem foto do documento oficial desta vez): só 3 cabeçalhos,
    // o mais curto de todos até agora — "Ambulância" (`presenca-ambulancia`, `sim-nao`, já
    // existente, nunca antes referenciado em nenhuma secção do BOJ, por isso sem `verEm` nenhum a
    // acrescentar), Danos, Outros comentários.
    id: '2026-08-21-outros-comentarios-numerado-liga-feminina-placard',
    aplicar: async () => {
      const config = await db.configuracoesRelatorio.get('boletim-organizacao-jogo')
      if (!config) return
      const dados = config.dadosFicheiro as { outrosComentarios: { templateNumerado?: { competicoes: string[] }[] } }
      if (dados.outrosComentarios.templateNumerado?.some((t) => t.competicoes.includes('liga-feminina-placard'))) return

      const templateLigaFemininaPlacard = (bojSeed as unknown as typeof dados).outrosComentarios.templateNumerado?.find((t) =>
        t.competicoes.includes('liga-feminina-placard'),
      )
      if (templateLigaFemininaPlacard) {
        dados.outrosComentarios.templateNumerado = [...(dados.outrosComentarios.templateNumerado ?? []), templateLigaFemininaPlacard]
      }

      await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: dados })
    },
  },
  {
    // "Campos fixos" (não específicos de competição) de "Outros comentários" — pedido do utilizador:
    // "campos que não são da competição... devem estar sempre... na raiz do bloco quando não há
    // template/campos da competição, ou no bullet point Outros Comentários quando há template".
    // Substitui por inteiro o mecanismo antigo já retirado (ponto anterior desta migração):
    // controlo antidopagem, flash interview, MVP/Ranking Puro Futebol (excluídos — já cobertos pelo
    // próprio template da Liga 3/BPI), Diretor de Campo, Diretores de Comunicação, Delegados por
    // equipa, Comandante da Força Policial/efetivos, Responsável da Emergência Médica, N.º de
    // ARDs/PCSs, Transmissão, Presenças relevantes (nomes) e os temas do Debriefing final. Também
    // torna universal o `verEm` de "Diretor de Comunicação" em "Organização da imprensa" (antes só
    // para Liga 3/BPI — agora este campo fixo cobre-o em qualquer competição, nunca duplicado) e
    // acrescenta `apenasSeSim` à Transmissão em "Informações Gerais" (só aparece quando houve).
    id: '2026-08-21-campos-fixos-outros-comentarios',
    aplicar: async () => {
      const config = await db.configuracoesRelatorio.get('boletim-organizacao-jogo')
      if (!config) return
      const dados = config.dadosFicheiro as {
        seccoes: {
          id: string
          camposReferenciados?: (string | { campoId: string; apenasSeSim?: boolean; verEm?: { competicoes?: string[]; bloco: string } })[]
          subseccoes?: { id: string; camposReferenciados?: (string | { campoId: string; verEm?: { competicoes?: string[]; bloco: string } })[] }[]
        }[]
        outrosComentarios: { camposFixos?: unknown }
      }
      if (dados.outrosComentarios.camposFixos) return

      dados.outrosComentarios.camposFixos = (bojSeed as unknown as typeof dados).outrosComentarios.camposFixos

      const informacoesGerais = dados.seccoes.find((s) => s.id === 'informacoes-gerais')
      if (informacoesGerais?.camposReferenciados) {
        informacoesGerais.camposReferenciados = informacoesGerais.camposReferenciados.map((ref) =>
          ref === 'transmissao' ? { campoId: 'transmissao', apenasSeSim: true } : ref,
        )
      }

      const organizacao = dados.seccoes.find((s) => s.id === 'organizacao')
      const organizacaoImprensa = organizacao?.subseccoes?.find((s) => s.id === 'organizacao-imprensa')
      if (organizacaoImprensa?.camposReferenciados) {
        organizacaoImprensa.camposReferenciados = organizacaoImprensa.camposReferenciados.map((ref) => {
          if (typeof ref !== 'string' && ref.campoId === 'diretor-imprensa' && ref.verEm) {
            return { ...ref, verEm: { bloco: ref.verEm.bloco } }
          }
          return ref
        })
      }

      await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: dados })
    },
  },
  {
    // Mais "campos fixos" de "Outros comentários" — pedido do utilizador: "ficaram por adicionar
    // alguns campos a este grupo mas que só devem aparecer no caso de anomalia ou algo ter corrido
    // mal". VAR (futebol)/VR (futsal), Procedimentos de segurança e Venda de bebidas alcoólicas são
    // VERIFICAÇÕES (não campos) — primeira vez que `camposFixos` referencia verificações
    // (`CamposFixosOutrosComentariosBoj.verificacoesReferenciadas`, novo), por isso também têm de
    // ficar excluídas de `verificacoesRestantes` ("Condições do Estádio/Pavilhão") — nunca
    // duplicadas — a app já faz isso sozinha (`idsVerificacaoReclamados` passou a ler também
    // `camposFixos.verificacoesReferenciadas`, código, não precisa de migração à parte). Os
    // restantes são campos com `apenasSeNao`/`apenasSeSim` (só aparecem quando algo correu mal):
    // Acompanhar media, Acompanhar controlo antidopagem, Controlo da disciplina com a equipa de
    // arbitragem, Fazer e enviar lineup final, "VAR — Problemas de operação" (excluído na Liga BPI,
    // que já o tem no próprio template "5. VAR") e Alteração da maquete.
    id: '2026-08-21-campos-fixos-outros-comentarios-anomalias',
    aplicar: async () => {
      const config = await db.configuracoesRelatorio.get('boletim-organizacao-jogo')
      if (!config) return
      const dados = config.dadosFicheiro as {
        outrosComentarios: {
          camposFixos?: {
            campos?: (string | { campoId: string })[]
            verificacoesReferenciadas?: string[]
          }
        }
      }
      const camposFixos = dados.outrosComentarios.camposFixos
      if (!camposFixos || camposFixos.verificacoesReferenciadas) return

      const camposFixosFrescos = (bojSeed as unknown as typeof dados).outrosComentarios.camposFixos
      if (!camposFixosFrescos) return

      const idsJaPresentes = new Set((camposFixos.campos ?? []).map((ref) => (typeof ref === 'string' ? ref : ref.campoId)))
      const novosCampos = (camposFixosFrescos.campos ?? []).filter((ref) => !idsJaPresentes.has(typeof ref === 'string' ? ref : ref.campoId))
      camposFixos.campos = [...(camposFixos.campos ?? []), ...novosCampos]
      camposFixos.verificacoesReferenciadas = camposFixosFrescos.verificacoesReferenciadas

      await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: dados })
    },
  },
  {
    // Vários ajustes ao BOJ, pedidos pelo utilizador depois de ver o relatório gerado a sério:
    // 1) `gestor-seguranca` ganha `ambito: 'por-equipa'` no próprio `Campo` — bug real: o guião já
    //    grava o valor com `equipa: 'visitada'` (`campoRef: 'gestor-seguranca', ambito: 'por-equipa'`
    //    nos 3 guiões), mas o `Campo` em si nunca declarava isso, por isso `linhaCampoReferenciado`
    //    procurava sempre `equipa: undefined` e "Organização de Segurança" saía sempre vazia.
    // 2) "Rega"/"Rega" (sim-nao) retirados de "Preparação do jogo — Equipa Visitada" — duplicavam
    //    com "Condições do Relvado/Piso" (única fonte correta). "Local de aquecimento" e "Cor dos
    //    coletes dos apanha-bolas" retirados por completo — pedido do utilizador, não são para o BOJ.
    // 3) "Organização de Segurança" ganha N.º de ARDs (`apenasSeSim`) e N.º de elementos da polícia —
    //    pedido do utilizador, mantidos também nos outros locais onde já apareciam (campos fixos de
    //    "Outros comentários", e o "N.º de ARDs" no próprio template numerado da Liga 3/Next Gen).
    // 4) N.º de ARDs/PCSs ganham `apenasSeSim` em TODOS os sítios onde aparecem (campos fixos,
    //    "Organização de Segurança", "Segurança" da Liga 3/Next Gen) — pedido do utilizador: "N.º de
    //    PCSs: Não" não vale a pena aparecer, só interessa quando a resposta é sim.
    id: '2026-08-28-ajustes-preparacao-seguranca-ards',
    aplicar: async () => {
      const campoGestorSeguranca = await db.campos.get('gestor-seguranca')
      if (campoGestorSeguranca && campoGestorSeguranca.ambito !== 'por-equipa') {
        await db.campos.update('gestor-seguranca', { ambito: 'por-equipa' })
      }

      const config = await db.configuracoesRelatorio.get('boletim-organizacao-jogo')
      if (!config) return
      type RefCampo = string | { campoId: string; apenasSeSim?: boolean; [chave: string]: unknown }
      const dados = config.dadosFicheiro as {
        seccoes: {
          id: string
          camposReferenciados?: RefCampo[]
          subseccoes?: { id: string; camposReferenciados?: RefCampo[] }[]
        }[]
        outrosComentarios: {
          camposFixos?: { campos?: RefCampo[] }
          templateNumerado?: { itens: { id: string; campos?: RefCampo[] }[] }[]
        }
      }

      const organizacao = dados.seccoes.find((s) => s.id === 'organizacao')
      const preparacaoJogo = organizacao?.subseccoes?.find((s) => s.id === 'preparacao-jogo')
      if (preparacaoJogo?.camposReferenciados) {
        const idsRetirados = new Set(['rega', 'rega-sim-nao', 'coletes-apanha-bolas', 'local-aquecimento'])
        preparacaoJogo.camposReferenciados = preparacaoJogo.camposReferenciados.filter(
          (ref) => !idsRetirados.has(typeof ref === 'string' ? ref : ref.campoId),
        )
      }

      const organizacaoSeguranca = dados.seccoes.find((s) => s.id === 'organizacao-seguranca')
      if (organizacaoSeguranca?.camposReferenciados && !organizacaoSeguranca.camposReferenciados.some((r) => typeof r !== 'string' && r.campoId === 'num-ards')) {
        organizacaoSeguranca.camposReferenciados.push(
          { campoId: 'num-ards', etiqueta: 'N.º de ARDs', apenasSeSim: true },
          { campoId: 'policiamento-obrigatorio', subCampo: 'numEfetivos', etiqueta: 'N.º de elementos da polícia' },
        )
      }

      function darApenasSeSim(refs: RefCampo[] | undefined, id: string) {
        const ref = refs?.find((r) => typeof r !== 'string' && r.campoId === id)
        if (ref && typeof ref !== 'string') ref.apenasSeSim = true
      }
      darApenasSeSim(dados.outrosComentarios.camposFixos?.campos, 'num-ards')
      darApenasSeSim(dados.outrosComentarios.camposFixos?.campos, 'num-pcss')
      for (const template of dados.outrosComentarios.templateNumerado ?? []) {
        const seguranca = template.itens.find((i) => i.id === 'seguranca')
        darApenasSeSim(seguranca?.campos, 'num-ards')
      }

      await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: dados })
    },
  },
  {
    // Nova competição "Taça de Portugal GT" (linha de topo, sem migração própria — chega sozinha
    // via `importarLinhasEmFalta`), mas o nome mudou para maiúsculas ("TAÇA DE PORTUGAL GT", pedido
    // do utilizador) depois de já ter sido semeada nalguns dispositivos com o nome original — semear
    // por linha nunca atualiza uma linha já existente, por isso precisa desta migração.
    id: '2026-08-28-taca-portugal-gt-nome-maiusculas',
    aplicar: async () => {
      const competicao = await db.competicoes.get('taca-portugal-gt')
      if (competicao && competicao.nome !== 'TAÇA DE PORTUGAL GT') {
        await db.competicoes.update('taca-portugal-gt', { nome: 'TAÇA DE PORTUGAL GT' })
      }
    },
  },
  {
    // Bug real corrigido: `fechoSemOcorrencias` (`ConfiguracaoRo`, `relatorioOcorrencias.ts`) foi
    // adicionado ao seed sem migração — em qualquer dispositivo onde a linha `relatorio-ocorrencias`
    // já tinha sido semeada antes desta alteração, `dadosFicheiro.fechoSemOcorrencias` ficava
    // `undefined`, e `gerarOutrosComentariosRo` (`geracaoRo.ts`) devolvia literalmente essa string
    // quando o RO não tinha nenhuma `Ocorrencia` registada — pedido do utilizador: "quando exporto o
    // relatório vai com undefined". `dadosFicheiro` nunca é editável pelo utilizador (mesma técnica
    // das migrações `ro-dadosficheiro-v1/v2/v3` acima: sobrescreve por inteiro com o seed atual).
    id: '2026-08-31-ro-fecho-sem-ocorrencias',
    aplicar: async () => {
      const config = await db.configuracoesRelatorio.get('relatorio-ocorrencias')
      if (!config) return
      const dados = config.dadosFicheiro as { fechoSemOcorrencias?: string }
      if (dados.fechoSemOcorrencias === undefined) {
        await db.configuracoesRelatorio.update('relatorio-ocorrencias', { dadosFicheiro: roSeed })
      }
    },
  },
  {
    // Pedido do utilizador: o slide "Apresentações e abertura" (3 guiões: futebol, futsal, futebol
    // de praia) tinha "demasiadas coisas" — subdividido em dois. Novo slide "Apresentação e lema"
    // (bullets 1-2 atuais: "Apresentar-me..."/lema) entra ANTES do resto, que fica no mesmo slide,
    // renomeado "Abertura da reunião" (bullets 3-7, renumerados 1-5 automaticamente — não há campo
    // de número no bullet, é só a posição no array). `campos` (arbitro-nome-associacao, competicao,
    // curiosidade, etc.) ficam todos em "Abertura da reunião" — nenhum se refere aos dois bullets
    // que saem (apresentação/lema são só procedimento, sem dado nenhum a preencher). Nenhuma
    // associação de `DestaqueBulletCampo` precisa de mudar: aponta sempre a um `bulletId` estável,
    // nunca a um slide (ver docstring de `DestaqueBulletCampo`, `domain/guiao.ts`) — confirmado a
    // rever `seed/destaques-bullet.json`, nenhuma referência aos dois bullets movidos. Reordena
    // `ordem` de todos os slides seguintes (+1, incluindo `ordemAlternativa.ordem` do Gestor de
    // Segurança, que espelha a posição da Segurança/Força Policial). Tal como as restruturações
    // anteriores deste tipo (ex.: "diretor-campo-emergencia-medica"), só corrige `db.guioes` (o
    // molde) — nunca `db.jogos.guiaoCongelado`: "editar o guião original nunca altera jogos
    // passados" (CLAUDE.md), jogos já criados mantêm o slide único tal como foi preparado.
    id: '2026-08-31-divide-apresentacoes-abertura',
    aplicar: async () => {
      const BULLET_APRESENTAR = 'Apresentar-me e boas-vindas em nome da FPF'
      const BULLET_LEMA = 'Relembrar o lema "Elevamos o Futebol"'

      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (!guiao) continue
        if (guiao.slides.some((s) => s.tema === 'Apresentação e lema')) continue

        const indiceAlvo = guiao.slides.findIndex((s) => s.tema === 'Apresentações e abertura')
        const alvo = guiao.slides[indiceAlvo]
        if (!alvo) continue

        const bulletApresentar = alvo.bullets.find((b) => b.texto === BULLET_APRESENTAR)
        const bulletLema = alvo.bullets.find((b) => b.texto === BULLET_LEMA)
        if (!bulletApresentar || !bulletLema) continue

        const ordemOriginal = alvo.ordem
        for (const s of guiao.slides) {
          if (s.ordem >= ordemOriginal) s.ordem += 1
          if (s.ordemAlternativa && s.ordemAlternativa.ordem >= ordemOriginal) s.ordemAlternativa.ordem += 1
        }

        alvo.bullets = alvo.bullets.filter((b) => b !== bulletApresentar && b !== bulletLema)
        alvo.tema = 'Abertura da reunião'

        guiao.slides.splice(indiceAlvo, 0, {
          id: 'apresentacao-e-lema',
          ordem: ordemOriginal,
          tema: 'Apresentação e lema',
          bullets: [bulletApresentar, bulletLema],
          campos: [],
        })

        await db.guioes.update(guiaoId, { slides: guiao.slides })
      }
    },
  },
  {
    // Ajuste ao bullet do lema no novo slide "Apresentação e lema" (ponto anterior), pedido do
    // utilizador logo a seguir: (1) `notaAntes` — "Antes de abrirmos a nossa reunião..." mostrado
    // sem número próprio, entre o bullet 1 ("Apresentar-me...") e este; (2) a descrição ganha
    // sub-bullets (linha a começar por "- ", nova sintaxe de `TextoComEnfase`, `ui/comum/`) para
    // "Respeito, ética, valores e integridade" e "Profissionalismo e fairplay no cumprimento das
    // funções", que antes estavam só a negrito dentro de uma frase corrida — negrito retirado
    // dessas duas frases (redundante depois de já serem a linha inteira de um sub-bullet, decisão
    // não pedida explicitamente). Procura o bullet pelo `texto` em qualquer slide dos 3 guiões
    // (não assume que a migração anterior encontrou "Apresentação e lema" — mais robusto a um
    // guião já editado pelo utilizador) e só substitui a descrição se ainda for exatamente a
    // antiga (regra 7 do CLAUDE.md — nunca sobrescrever uma edição já feita pelo utilizador).
    id: '2026-08-31-lema-notaantes-subbullets',
    aplicar: async () => {
      const TEXTO_BULLET = 'Relembrar o lema "Elevamos o Futebol"'
      const NOTA_ANTES = 'Antes de abrirmos a nossa reunião...'
      const DESCRICAO_ANTIGA =
        'Como podemos elevar o futebol? **Respeito, ética, valores e integridade**.\nApelo: **Profissionalismo e fairplay** no cumprimento das funções'
      const DESCRICAO_NOVA =
        'Como podemos elevar o futebol?\n- Respeito, ética, valores e integridade\nApelo:\n- Profissionalismo e fairplay no cumprimento das funções'

      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (!guiao) continue

        let mudou = false
        for (const slide of guiao.slides) {
          const bullet = slide.bullets.find((b) => b.texto === TEXTO_BULLET)
          if (!bullet) continue
          if (!bullet.notaAntes) {
            bullet.notaAntes = NOTA_ANTES
            mudou = true
          }
          if (bullet.descricao === DESCRICAO_ANTIGA) {
            bullet.descricao = DESCRICAO_NOVA
            mudou = true
          }
        }
        if (mudou) await db.guioes.update(guiaoId, { slides: guiao.slides })
      }
    },
  },
  {
    // Correção ao ponto anterior — pedido do utilizador ao ver o resultado: "o que quero é um
    // subbullet para Respeito, outro para Ética, outro para Valores, outro para Integridade,
    // depois outro para Profissionalismo e outro para Fairplay" (não um sub-bullet só com a frase
    // inteira) — "as palavras que eram bold, devem manter-se". Cada palavra passa a sub-bullet
    // próprio, a negrito outra vez (a remoção do negrito no ponto anterior foi decisão minha, não
    // pedida — corrigida agora). Mesmo padrão de sempre: procura por `texto`, só substitui se a
    // descrição ainda for exatamente a da migração anterior (nunca sobrescreve uma edição já feita
    // pelo utilizador).
    id: '2026-08-31-lema-subbullets-por-palavra',
    aplicar: async () => {
      const TEXTO_BULLET = 'Relembrar o lema "Elevamos o Futebol"'
      const DESCRICAO_ANTERIOR =
        'Como podemos elevar o futebol?\n- Respeito, ética, valores e integridade\nApelo:\n- Profissionalismo e fairplay no cumprimento das funções'
      const DESCRICAO_NOVA =
        'Como podemos elevar o futebol?\n- **Respeito**\n- **Ética**\n- **Valores**\n- **Integridade**\nApelo:\n- **Profissionalismo**\n- **Fairplay** no cumprimento das funções'

      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (!guiao) continue

        let mudou = false
        for (const slide of guiao.slides) {
          const bullet = slide.bullets.find((b) => b.texto === TEXTO_BULLET)
          if (bullet && bullet.descricao === DESCRICAO_ANTERIOR) {
            bullet.descricao = DESCRICAO_NOVA
            mudou = true
          }
        }
        if (mudou) await db.guioes.update(guiaoId, { slides: guiao.slides })
      }
    },
  },
  {
    // Bug real corrigido, pedido do utilizador: "toda a informação que atualmente é guardada e
    // que aparece como sugestão nos campos para os jogos seguintes, se mantenha na app mesmo que
    // eu apague os jogos". O único caso onde isso não acontecia era a sugestão de Estádio ao criar
    // um jogo novo (`NovoJogoDialog.tsx`) — lia `Jogo.estadio` diretamente de jogos passados dessa
    // equipa, nunca da ficha (`valoresPerfilEquipa`), por isso desaparecia ao apagar esses jogos
    // (`eliminarJogo`). Corrigido gravando também na ficha (campo `local`, sempre que "Local" é
    // respondido — criação do jogo ou depois, na Reunião — ver `criarJogo`/`sincronizarEstadioJogo`)
    // e lendo a sugestão a partir daí. Esta migração faz o backfill para dispositivos já em uso:
    // sem ela, um utilizador que já tenha jogos criados antes desta versão só via a ficha populada
    // ao criar o PRÓXIMO jogo — se entretanto apagasse os jogos antigos primeiro, perdia a
    // informação na mesma. Preenche a ficha de cada equipa com o Estádio do jogo mais recente (por
    // `dataHora`) onde jogou em casa, só se a ficha ainda não tiver nada gravado para "local".
    id: '2026-08-31-backfill-perfil-equipa-local',
    aplicar: async () => {
      const jogos = await db.jogos.toArray()
      const maisRecentePorEquipa = new Map<string, (typeof jogos)[number]>()
      for (const jogo of jogos) {
        if (!jogo.estadio?.trim()) continue
        const atual = maisRecentePorEquipa.get(jogo.equipaVisitadaId)
        if (!atual || jogo.dataHora > atual.dataHora) maisRecentePorEquipa.set(jogo.equipaVisitadaId, jogo)
      }
      for (const [equipaId, jogo] of maisRecentePorEquipa) {
        const existente = await db.valoresPerfilEquipa.where({ equipaId, campoId: 'local' }).first()
        if (!existente) {
          await db.valoresPerfilEquipa.add({ id: crypto.randomUUID(), equipaId, campoId: 'local', valor: jogo.estadio })
        }
      }
    },
  },
  {
    // Pedido do utilizador: "No slide Abertura da reunião, meter antes do bullet 1 uma frase sem
    // bullet 'Vamos então dar início à nossa reunião...'" — mesmo mecanismo de `notaAntes` (`Bullet`,
    // `domain/guiao.ts`) já usado no ponto 290 para o slide "Apresentação e lema". Procura o bullet
    // pelo `texto` em qualquer slide dos 3 guiões (mais robusto a um guião entretanto editado do
    // que assumir que encontra o slide "Abertura da reunião" pelo tema) e só define `notaAntes` se
    // ainda não tiver nenhum (nunca sobrescreve uma edição já feita pelo utilizador).
    id: '2026-08-31-abertura-notaantes',
    aplicar: async () => {
      const TEXTO_BULLET = 'Identificar jogo e breve curiosidade'
      const NOTA_ANTES = 'Vamos então dar início à nossa reunião...'

      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (!guiao) continue

        let mudou = false
        for (const slide of guiao.slides) {
          const bullet = slide.bullets.find((b) => b.texto === TEXTO_BULLET)
          if (bullet && !bullet.notaAntes) {
            bullet.notaAntes = NOTA_ANTES
            mudou = true
          }
        }
        if (mudou) await db.guioes.update(guiaoId, { slides: guiao.slides })
      }
    },
  },
  {
    // Pedido do utilizador, ao rever o resultado numa foto do BOJ/apresentação: substituir "Como
    // podemos elevar o futebol?" por "O que se espera de nós para este desígnio?" no início da
    // descrição do bullet do lema (slide "Apresentação e lema"). Mesmo padrão de sempre: procura
    // pelo `texto` do bullet em qualquer slide dos 3 guiões, só substitui se a descrição ainda for
    // exatamente a anterior (nunca sobrescreve uma edição já feita pelo utilizador).
    id: '2026-09-01-lema-pergunta-designio',
    aplicar: async () => {
      const TEXTO_BULLET = 'Relembrar o lema "Elevamos o Futebol"'
      const DESCRICAO_ANTERIOR =
        'Como podemos elevar o futebol?\n- **Respeito**\n- **Ética**\n- **Valores**\n- **Integridade**\nApelo:\n- **Profissionalismo**\n- **Fairplay** no cumprimento das funções'
      const DESCRICAO_NOVA =
        'O que se espera de nós para este desígnio?\n- **Respeito**\n- **Ética**\n- **Valores**\n- **Integridade**\nApelo:\n- **Profissionalismo**\n- **Fairplay** no cumprimento das funções'

      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (!guiao) continue

        let mudou = false
        for (const slide of guiao.slides) {
          const bullet = slide.bullets.find((b) => b.texto === TEXTO_BULLET)
          if (bullet && bullet.descricao === DESCRICAO_ANTERIOR) {
            bullet.descricao = DESCRICAO_NOVA
            mudou = true
          }
        }
        if (mudou) await db.guioes.update(guiaoId, { slides: guiao.slides })
      }
    },
  },
  {
    // Pedido do utilizador, ao rever o resultado numa foto: "passa este bullet point 1 (e também a
    // mensagem 'Vamos dar início...') e os campos que estão associados a ele... para o slide
    // anterior 'apresentação e lema' e fica como bullet point 3". Move o bullet "Identificar jogo e
    // breve curiosidade" (com o `notaAntes` que já tinha, ponto 293) do fim de "Abertura da
    // reunião" para o fim de "Apresentação e lema" (fica automaticamente o 3.º, é só posição no
    // array). Os campos que só apareciam com este bullet em destaque no modo Apresentação
    // (competição/jornada/visitado/visitante/curiosidade) têm de viajar com ele — ao contrário de
    // `DestaqueBulletCampo.bulletId` (estável, nunca precisa de mudar, aponta ao bullet não ao
    // slide), a lista de campos de um slide (`Slide.campos`) é que decide QUAIS campos aparecem
    // nesse slide (a apresentação filtra dentro dela por destaque) — se ficassem em "Abertura da
    // reunião", nunca apareciam mais, porque o bullet que os destaca já não está lá. Idempotente:
    // salta se "Apresentação e lema" já tiver este bullet.
    id: '2026-09-01-move-identificar-jogo-para-apresentacao-lema',
    aplicar: async () => {
      const TEXTO_BULLET = 'Identificar jogo e breve curiosidade'
      const CAMPOS_A_MOVER = ['competicao', 'jornada', 'visitado', 'visitante', 'curiosidade']

      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (!guiao) continue

        const lema = guiao.slides.find((s) => s.tema === 'Apresentação e lema')
        const abertura = guiao.slides.find((s) => s.tema === 'Abertura da reunião')
        if (!lema || !abertura) continue
        if (lema.bullets.some((b) => b.texto === TEXTO_BULLET)) continue

        const indiceBullet = abertura.bullets.findIndex((b) => b.texto === TEXTO_BULLET)
        if (indiceBullet === -1) continue
        const [bullet] = abertura.bullets.splice(indiceBullet, 1)
        lema.bullets.push(bullet!)

        for (const campoId of CAMPOS_A_MOVER) {
          const indiceCampo = abertura.campos.findIndex((c) => (typeof c === 'string' ? c === campoId : c.campoRef === campoId))
          if (indiceCampo === -1) continue
          const [campo] = abertura.campos.splice(indiceCampo, 1)
          lema.campos.push(campo!)
        }

        await db.guioes.update(guiaoId, { slides: guiao.slides })
      }
    },
  },
  {
    // Pedido do utilizador: "entre o bullet 3 e 4 coloca a frase 'E antes de iniciarmos a nossa
    // checklist operacional...'" (no slide "Abertura da reunião", depois da renumeração do ponto
    // 295 — bullet 3 "Apresentar equipa de arbitragem...", bullet 4 "Relembrar que existem
    // procedimentos..."). Mesmo mecanismo de `notaAntes` de sempre — aplicado ao bullet "Relembrar
    // que existem procedimentos de violência, racismo, xenofobia e discriminação", único texto
    // nesta posição nos 3 guiões.
    id: '2026-09-01-abertura-notaantes-checklist',
    aplicar: async () => {
      const TEXTO_BULLET = 'Relembrar que existem procedimentos de violência, racismo, xenofobia e discriminação'
      const NOTA_ANTES = 'E antes de iniciarmos a nossa checklist operacional...'

      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (!guiao) continue

        let mudou = false
        for (const slide of guiao.slides) {
          const bullet = slide.bullets.find((b) => b.texto === TEXTO_BULLET)
          if (bullet && !bullet.notaAntes) {
            bullet.notaAntes = NOTA_ANTES
            mudou = true
          }
        }
        if (mudou) await db.guioes.update(guiaoId, { slides: guiao.slides })
      }
    },
  },
  {
    // Pedido do utilizador, a ver fotos do resultado: quando um nome é capturado num slide com
    // `pessoa`, deve ficar com um rótulo antes ("Nome do Comandante: João Silva"), não o nome nu
    // como acontecia até agora — só as pessoas por-equipa (Gestor de Segurança, Diretor de
    // Comunicação, Delegados) já ficavam prefixadas, com o nome do clube (`formatarNomes`,
    // `domain/guiao.ts`, inalterado). Três ajustes: (1) `PessoaSlide` ganha `etiquetaComNome?`
    // (rótulo só para quando HÁ nome — por omissão usa `etiqueta`, o mesmo texto do vazio); usado só
    // em "Emergência Médica", para o vazio poder continuar "Nome / responsável" mas o preenchido
    // ficar só "Nome". (2) "Nome do comandante" (Segurança/Força Policial) passa a "Nome do
    // Comandante" (etiqueta única, serve os dois estados). (3) `PessoaSlide.camposOrigem` (usado só
    // no combo árbitro+4.º árbitro de "Countdown e arbitragem", futebol/futsal) muda de `string[]`
    // para `{campoId, etiqueta}[]` — cada nome só se distinguia por posição antes, agora cada um tem
    // o seu rótulo ("Nome do árbitro"/"Nome do 4º árbitro"). Deteta a forma antiga (`string[]`) pelo
    // primeiro elemento ser string, e converte.
    id: '2026-09-01-etiquetas-pessoa-com-nome',
    aplicar: async () => {
      const ETIQUETAS_CAMPOS_ORIGEM: Record<string, string> = {
        'arbitro-nome-associacao': 'Nome do árbitro',
        'quarto-arbitro': 'Nome do 4º árbitro',
      }

      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (!guiao) continue

        let mudou = false
        for (const slide of guiao.slides) {
          if (!slide.pessoa) continue
          const pessoa = slide.pessoa

          if (pessoa.etiqueta === 'Nome do comandante') {
            pessoa.etiqueta = 'Nome do Comandante'
            mudou = true
          }

          if (pessoa.etiqueta === 'Nome / responsável' && !pessoa.etiquetaComNome) {
            pessoa.etiquetaComNome = 'Nome'
            mudou = true
          }

          const camposOrigemAntigo = pessoa.camposOrigem as unknown
          if (Array.isArray(camposOrigemAntigo) && typeof camposOrigemAntigo[0] === 'string') {
            pessoa.camposOrigem = (camposOrigemAntigo as string[]).map((campoId) => ({
              campoId,
              etiqueta: ETIQUETAS_CAMPOS_ORIGEM[campoId] ?? campoId,
            }))
            mudou = true
          }
        }
        if (mudou) await db.guioes.update(guiaoId, { slides: guiao.slides })
      }
    },
  },
  {
    // Pedido do utilizador: "passa jornada para cima de competição" — no slide "Apresentação e
    // lema" (ponto 295, para onde estes campos foram movidos). Idempotente: só mexe se "jornada"
    // ainda estiver depois de "competição".
    id: '2026-09-01-jornada-antes-competicao-apresentacao-lema',
    aplicar: async () => {
      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (!guiao) continue
        const lema = guiao.slides.find((s) => s.tema === 'Apresentação e lema')
        if (!lema) continue

        const idCampo = (c: (typeof lema.campos)[number]) => (typeof c === 'string' ? c : c.campoRef)
        const indiceJornada = lema.campos.findIndex((c) => idCampo(c) === 'jornada')
        const indiceCompeticao = lema.campos.findIndex((c) => idCampo(c) === 'competicao')
        if (indiceJornada === -1 || indiceCompeticao === -1 || indiceJornada < indiceCompeticao) continue

        const [jornada] = lema.campos.splice(indiceJornada, 1)
        const novoIndiceCompeticao = lema.campos.findIndex((c) => idCampo(c) === 'competicao')
        lema.campos.splice(novoIndiceCompeticao, 0, jornada!)

        await db.guioes.update(guiaoId, { slides: guiao.slides })
      }
    },
  },
  {
    // Pedido do utilizador: "troca o bullet 1 com o 2 na segurança (força policial)" — "N.º de
    // efetivos" passa a 2.º, "Garantidas as condições (de segurança)?" (texto varia por desporto)
    // passa a 1.º. Também: "Mais alguma informação relevante?" ganha "a nível de segurança" no
    // fim, pedido no mesmo balanço. Cada ajuste idempotente à parte (a troca guarda-se por posição,
    // o texto por conteúdo exato) para nenhum dos dois bloquear o outro se só um já tiver corrido.
    id: '2026-09-01-seguranca-forca-policial-ordem-e-texto',
    aplicar: async () => {
      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (!guiao) continue
        const slide = guiao.slides.find((s) => s.tema === 'Segurança (Força Policial)')
        if (!slide) continue

        let mudou = false
        if (slide.bullets[0]?.texto === 'N.º de efetivos') {
          const [efetivos] = slide.bullets.splice(0, 1)
          slide.bullets.splice(1, 0, efetivos!)
          mudou = true
        }
        const bulletInformacao = slide.bullets.find((b) => b.texto === 'Mais alguma informação relevante?')
        if (bulletInformacao) {
          bulletInformacao.texto = 'Mais alguma informação relevante a nível de segurança?'
          mudou = true
        }
        if (mudou) await db.guioes.update(guiaoId, { slides: guiao.slides })
      }
    },
  },
  {
    // Três ajustes ao slide "Emergência Médica", pedidos juntos pelo utilizador: (1) troca o bullet
    // "Localização do desfibrilhador (DAE)..." com "Entidade? N.º de elementos?...", este último
    // passa a 2.º; (2) os campos Entidade/N.º de elementos/Localização da equipa/N.º de macas
    // passam para os primeiros 4 lugares da lista de campos (antes de DAE/ambulâncias); (3) a frase
    // "Relembrar acessos disponíveis em caso de emergência" sai do fim do bullet "N.º de
    // ambulâncias? Sua localização?..." e passa a `notaAntes` do bullet seguinte ("Entrada só ao
    // sinal..."/"Referir que só..."). Texto exato varia por desporto (futebol tem "N.º de" antes de
    // "ambulâncias", futsal/praia não) — por isso a deteção é por conteúdo parcial (`includes`),
    // nunca por igualdade exata do texto completo.
    id: '2026-09-01-emergencia-medica-ordem-e-nota',
    aplicar: async () => {
      const ORDEM_CAMPOS_DESEJADA = ['em-entidade', 'em-num-elementos', 'em-localizacao', 'em-num-macas']

      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (!guiao) continue
        const slide = guiao.slides.find((s) => s.tema === 'Emergência Médica')
        if (!slide) continue

        let mudou = false

        const indiceDae = slide.bullets.findIndex((b) => b.texto.startsWith('Localização do desfibrilhador'))
        const indiceEntidade = slide.bullets.findIndex((b) => b.texto.startsWith('Entidade? N.º de elementos?'))
        if (indiceDae !== -1 && indiceEntidade !== -1 && indiceDae < indiceEntidade) {
          const [dae] = slide.bullets.splice(indiceDae, 1)
          const novoIndiceEntidade = slide.bullets.findIndex((b) => b.texto.startsWith('Entidade? N.º de elementos?'))
          slide.bullets.splice(novoIndiceEntidade + 1, 0, dae!)
          mudou = true
        }

        const primeiros4Atuais = slide.campos.slice(0, 4).map((c) => c.campoRef)
        if (primeiros4Atuais.join(',') !== ORDEM_CAMPOS_DESEJADA.join(',')) {
          const extraidos = ORDEM_CAMPOS_DESEJADA.map((id) => slide.campos.find((c) => c.campoRef === id)).filter((c) => !!c)
          const resto = slide.campos.filter((c) => !ORDEM_CAMPOS_DESEJADA.includes(c.campoRef))
          slide.campos = [...extraidos, ...resto]
          mudou = true
        }

        const indiceAmbulancias = slide.bullets.findIndex((b) => b.texto.includes('Sua localização?'))
        if (indiceAmbulancias !== -1) {
          const bulletAmbulancias = slide.bullets[indiceAmbulancias]!
          const SUFIXO = ' Relembrar acessos disponíveis em caso de emergência'
          if (bulletAmbulancias.texto.endsWith(SUFIXO)) {
            bulletAmbulancias.texto = bulletAmbulancias.texto.slice(0, -SUFIXO.length)
            mudou = true
          }
          const proximo = slide.bullets[indiceAmbulancias + 1]
          if (proximo && !proximo.notaAntes) {
            proximo.notaAntes = 'Relembrar acessos disponíveis em caso de emergência'
            mudou = true
          }
        }

        if (mudou) await db.guioes.update(guiaoId, { slides: guiao.slides })
      }
    },
  },
  {
    // Pedido do utilizador: "Substituir marcador elétrico por eletrónico" — só a etiqueta do campo
    // (`campos.json`), o id `marcador-eletrico` mantém-se (nunca mostrado, é só a chave interna).
    id: '2026-09-07-marcador-eletronico',
    aplicar: async () => {
      const campo = await db.campos.get('marcador-eletrico')
      if (campo && campo.etiqueta !== 'Marcador eletrónico') {
        await db.campos.update('marcador-eletrico', { etiqueta: 'Marcador eletrónico' })
      }
    },
  },
  {
    // Duplicação real corrigida, pedido do utilizador (ponto 307/308 do `docs/ESTADO.md`): um
    // `PontoValidar`/`RegistoBoj` de anomalia SEM bloco escolhido entrava automaticamente nas DUAS
    // secções fixas de Condições (Relvado/Piso e Estádio/Pavilhão), por ambas terem
    // `{"tipo":"pontosValidar"}`/`{"tipo":"registosBoj"}` no `alimentadoPor`. Decisão do utilizador:
    // sem bloco escolhido, passa a aparecer só como candidato em "Dados por inserir" (arrastar para
    // o bloco certo), nunca automaticamente em nenhuma das duas — por isso os dois tipos de origem
    // saem do `alimentadoPor` de ambas. O mecanismo em si continua a existir (configurável em
    // Configuração > BOJ para quem quiser reativá-lo nalguma secção própria), só deixa de estar
    // ativo por omissão nestas duas. `PontoValidar.seccaoId`/`RegistoBoj.seccaoId` continuam a
    // funcionar tal como antes — um ponto/registo com bloco escolhido entra sempre sozinho aí.
    id: '2026-09-07-condicoes-sem-pontosValidar-registosBoj-genericos',
    aplicar: async () => {
      const config = await db.configuracoesRelatorio.get('boletim-organizacao-jogo')
      if (!config) return
      const dados = config.dadosFicheiro as {
        seccoes: { id: string; alimentadoPor?: { tipo: string }[] }[]
      }
      let alterou = false
      for (const idSeccao of ['condicoes-relvado', 'condicoes-estadio']) {
        const secao = dados.seccoes.find((s) => s.id === idSeccao)
        if (!secao?.alimentadoPor) continue
        const filtrado = secao.alimentadoPor.filter((o) => o.tipo !== 'pontosValidar' && o.tipo !== 'registosBoj')
        if (filtrado.length !== secao.alimentadoPor.length) {
          secao.alimentadoPor = filtrado
          alterou = true
        }
      }
      if (alterou) await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: dados })
    },
  },
  {
    // Bug real corrigido, pedido do utilizador: 'O bullet diz "Relembrar minutos da identificação e
    // formação no túnel", se eu meter N/A nos "Minutos para identificação", deve passar a dizer
    // "Relembrar minutos para formação no túnel"'. Novo campo `Bullet.textosQuandoNaoAplicavel`
    // (`domain/guiao.ts`) — troca texto/descrição quando o campo referenciado está marcado N/A
    // neste jogo, avaliado em `textoResolvidoBullet`/`resolverSlides`. Só `db.guioes` (o molde) —
    // ver migração seguinte para `db.jogos`.
    id: '2026-09-13-countdown-texto-quando-na',
    aplicar: async () => {
      const guiaoFutebol = await db.guioes.get('guiao-futebol')
      const slide = guiaoFutebol?.slides.find((s) => s.tema === 'Countdown e arbitragem')
      const bullet = slide?.bullets.find((b) => b.texto === 'Relembrar minutos da identificação e formação no túnel')
      if (guiaoFutebol && bullet && !bullet.textosQuandoNaoAplicavel) {
        bullet.textosQuandoNaoAplicavel = [
          { campoId: 'countdown-identificacao', texto: 'Relembrar minutos para formação no túnel' },
          { campoId: 'countdown-formacao', texto: 'Relembrar minutos para identificação' },
        ]
        await db.guioes.update('guiao-futebol', { slides: guiaoFutebol.slides })
      }
    },
  },
  {
    // Como '2026-08-07-protocolo-multibolas-jogos-existentes' — a migração anterior só corrige
    // `db.guioes`, um jogo já criado tem a sua própria cópia congelada (`Jogo.guiaoCongelado`).
    // Seguro tocar em jogos já criados: `textosQuandoNaoAplicavel` é um campo completamente novo,
    // nenhum jogo teve alguma vez forma de o editar, por isso não há edição do utilizador a arriscar
    // sobrescrever.
    id: '2026-09-13-countdown-texto-quando-na-jogos-existentes',
    aplicar: async () => {
      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        const slide = jogo.guiaoCongelado.slides.find((s) => s.tema === 'Countdown e arbitragem')
        const bullet = slide?.bullets.find((b) => b.texto === 'Relembrar minutos da identificação e formação no túnel')
        if (!bullet || bullet.textosQuandoNaoAplicavel) continue
        bullet.textosQuandoNaoAplicavel = [
          { campoId: 'countdown-identificacao', texto: 'Relembrar minutos para formação no túnel' },
          { campoId: 'countdown-formacao', texto: 'Relembrar minutos para identificação' },
        ]
        await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
      }
    },
  },
  {
    // Bug real corrigido, pedido do utilizador: "na liga BPI tenho que adicionar 2x as ações do
    // clube, parece que os campos das ações da competição e o 'normal' não estão ligados". Os dois
    // campos partilham sempre o mesmo `ValorCampo` (mesmo `campo.id`) esteja a pergunta onde estiver
    // — não há dados nenhuns "desligados" para ligar — mas `acoes-clube`/`acoes-fpf` estavam também
    // declarados em `Competicao.camposObrigatorios` da Liga BPI (`seed/competicoes.json`), o que faz
    // `calcularPendentes` (`domain/pendentes.ts`) mostrar DOIS pendentes para a mesma coisa — um em
    // "Campos da competição", outro em "Campos da Reunião" (slide "Diretor de Comunicação") — "de
    // propósito" para competições onde esse slide pode não aparecer (guião condicionado a
    // `diretor-imprensa: sim`). Na Liga BPI, `diretor-imprensa` já é ele próprio um campo obrigatório
    // descrito como "presença em todos os jogos" — o slide da Reunião está sempre garantido, por
    // isso os dois campos aqui eram puramente redundantes, nunca um "de propósito". Removidos do
    // `campos`/`camposObrigatorios` da Liga BPI só (Liga 3 Placard mantém-nos — lá `diretor-imprensa`
    // não é garantido, a redundância continua a servir de rede de segurança).
    //
    // REVERTIDA pela migração '2026-09-14-liga-bpi-repor-acoes-competicao' — o utilizador esclareceu
    // que o duplo pendente ("Campos da competição" + "Campos da Reunião") é o comportamento
    // pretendido, sempre que um campo for as duas coisas ao mesmo tempo, para QUALQUER competição:
    // "Os campos da competição devem ter primazia sobre os outros... se este campo também for campo
    // da competição, ele deve aparecer também nos campos da competição e basta que preencha um
    // deles, para desaparecerem dos 2 locais." Mantida no histórico só para não perder o registo;
    // deixou de refletir o comportamento atual.
    id: '2026-09-13-liga-bpi-sem-acoes-duplicadas',
    aplicar: async () => {
      const ligaBpi = await db.competicoes.get('liga-bpi')
      if (!ligaBpi) return
      const filtrado = ligaBpi.camposObrigatorios.filter((c) => c.campoRef !== 'acoes-clube' && c.campoRef !== 'acoes-fpf')
      if (filtrado.length !== ligaBpi.camposObrigatorios.length) {
        await db.competicoes.update('liga-bpi', { camposObrigatorios: filtrado })
      }
    },
  },
  {
    // Bug real corrigido, pedido do utilizador: "criei um jogo da liga bpi [noutro dispositivo],
    // depois copiei o jogo para este dispositivo, criei outro também do mesmo clube a jogar em casa
    // e não apareceu o estádio pré-preenchido". A migração '2026-08-31-backfill-perfil-equipa-local'
    // já cobria jogos criados ANTES dela correr — mas corre uma única vez por dispositivo; um jogo
    // recebido por `.dfpf` DEPOIS disso nunca mais era apanhado, porque `importarPacoteJogo`
    // (`adapters/ficheiros/dfpf.ts`) nunca sincronizava "Local" com a ficha da equipa (só
    // `sincronizarPerfilEquipa`, que exclui esse campo de propósito — ver `criarJogo`, `jogos.ts`;
    // já corrigido diretamente em `importarPacoteJogo` para jogos importados a partir de agora).
    // Repete exatamente o mesmo backfill da migração de 2026-08-31, com id novo, para apanhar
    // também os jogos importados por `.dfpf` entretanto, em qualquer dispositivo onde a primeira já
    // tinha corrido.
    id: '2026-09-14-backfill-perfil-equipa-local-outra-vez',
    aplicar: async () => {
      const jogos = await db.jogos.toArray()
      const maisRecentePorEquipa = new Map<string, (typeof jogos)[number]>()
      for (const jogo of jogos) {
        if (!jogo.estadio?.trim()) continue
        const atual = maisRecentePorEquipa.get(jogo.equipaVisitadaId)
        if (!atual || jogo.dataHora > atual.dataHora) maisRecentePorEquipa.set(jogo.equipaVisitadaId, jogo)
      }
      for (const [equipaId, jogo] of maisRecentePorEquipa) {
        const existente = await db.valoresPerfilEquipa.where({ equipaId, campoId: 'local' }).first()
        if (!existente) {
          await db.valoresPerfilEquipa.add({ id: crypto.randomUUID(), equipaId, campoId: 'local', valor: jogo.estadio })
        }
      }
    },
  },
  {
    // Reverte '2026-09-13-liga-bpi-sem-acoes-duplicadas' — esclarecimento do utilizador: "Os campos
    // da competição devem ter primazia sobre os outros, ou seja, um campo que já faz parte dos
    // campos da reunião... deve aparecer nos pendentes como campo da reunião..., mas se este campo
    // também for campo da competição, ele deve aparecer também nos campos da competição e basta que
    // preencha um deles, para desaparecerem dos 2 locais. Isto deve acontecer com qualquer campo da
    // competição que seja também campo da reunião" — ou seja, o duplo pendente é sempre o desenho
    // certo (já documentado em `pendentes.ts`: "responder de um lado marca ambos como preenchidos"),
    // não uma redundância a evitar. Repõe `acoes-clube`/`acoes-fpf` em `Competicao.camposObrigatorios`
    // da Liga BPI para quem já tinha corrido a migração anterior — idempotente, só acrescenta o que
    // ainda não estiver lá.
    id: '2026-09-14-liga-bpi-repor-acoes-competicao',
    aplicar: async () => {
      const ligaBpi = await db.competicoes.get('liga-bpi')
      if (!ligaBpi) return
      const refsEmFalta = ['acoes-clube', 'acoes-fpf'].filter((ref) => !ligaBpi.camposObrigatorios.some((c) => c.campoRef === ref))
      if (refsEmFalta.length === 0) return
      const camposObrigatorios = [
        ...ligaBpi.camposObrigatorios,
        ...refsEmFalta.map((campoRef) => ({ campoRef, momento: 'pre' as const, confirmacaoPos: true })),
      ]
      await db.competicoes.update('liga-bpi', { camposObrigatorios })
    },
  },
  {
    // Pedido do utilizador: "no diretor de comunicação aparece 'levar o árbitro a testar o var'.
    // É para retirar dos bullets da reunião, isso é um procedimento pré jogo, coloca aí" — sai do
    // bullet do slide "Diretor de Comunicação" (`guiao-futebol.json`, só futebol tem VAR) e passa a
    // procedimento universal `levar-arbitro-testar-var` (`seed/campos.json`, `tipo:
    // 'combinado-nao-combinado'`, `momento: 'pre'`, condicionado a `{id: 'var', quando: 'sim'}` —
    // mesmo padrão de "Combinar processo da Flash interview"). O campo novo chega sozinho por
    // `importarLinhasEmFalta` (sem migração própria); esta migração só remove o bullet agora
    // redundante, de `db.guioes` (o molde) e de `db.jogos` já criados (`guiaoCongelado`) — mesmo
    // padrão de '2026-08-09-desfazer-acompanhar-media'.
    id: '2026-09-14-var-teste-vira-procedimento',
    aplicar: async () => {
      const guiaoFutebol = await db.guioes.get('guiao-futebol')
      const slideMolde = guiaoFutebol?.slides.find((s) => s.tema === 'Diretor de Comunicação')
      if (guiaoFutebol && slideMolde) {
        const antes = slideMolde.bullets.length
        slideMolde.bullets = slideMolde.bullets.filter((b) => b.texto !== 'Levar o árbitro a testar o VAR')
        if (slideMolde.bullets.length !== antes) await db.guioes.update('guiao-futebol', { slides: guiaoFutebol.slides })
      }

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        const slide = jogo.guiaoCongelado.slides.find((s) => s.tema === 'Diretor de Comunicação')
        if (!slide) continue
        const antes = slide.bullets.length
        slide.bullets = slide.bullets.filter((b) => b.texto !== 'Levar o árbitro a testar o VAR')
        if (slide.bullets.length !== antes) await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
      }
    },
  },
  {
    // Pedido do utilizador: "Remove do slide do countdown e arbitragem a frase 'Acertar hora
    // do(a)...'" — `Slide.avisoDestacado`, mostrado em destaque no topo do slide "Countdown e
    // arbitragem" (`EcraReuniao.tsx`/`ModoApresentacao.tsx`), só em `guiao-futebol.json`.
    id: '2026-09-14-remover-aviso-acertar-hora-arbitro',
    aplicar: async () => {
      const guiaoFutebol = await db.guioes.get('guiao-futebol')
      const slideMolde = guiaoFutebol?.slides.find((s) => s.tema === 'Countdown e arbitragem')
      if (guiaoFutebol && slideMolde?.avisoDestacado === 'ACERTAR HORA DO(A) ÁRBITRO(A) DO JOGO') {
        delete slideMolde.avisoDestacado
        await db.guioes.update('guiao-futebol', { slides: guiaoFutebol.slides })
      }

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        const slide = jogo.guiaoCongelado.slides.find((s) => s.tema === 'Countdown e arbitragem')
        if (slide?.avisoDestacado !== 'ACERTAR HORA DO(A) ÁRBITRO(A) DO JOGO') continue
        delete slide.avisoDestacado
        await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
      }
    },
  },
  {
    // Pedido do utilizador: pausas para hidratação, novo campo `pausas-hidratacao` (`sim-nao-com-
    // numeros-por-parte`, `seed/campos.json`), só em futebol (`guiao-futebol.json`, única linha
    // tocada). Duas alterações ao slide "Countdown e arbitragem", já existente em qualquer
    // dispositivo usado antes desta versão — por isso precisam de migração, ao contrário do campo
    // em si (linha nova, chega sozinha por `importarLinhasEmFalta`): (1) `campoRef:
    // 'pausas-hidratacao'` entra no `campos` do slide, logo depois de "Minutos para formação no
    // túnel"; (2) o bullet "Relembrar minutos da identificação e formação no túnel" ganha
    // `fraseAdicionalQuandoSim` (acrescenta "Relembrar também pausas para hidratação" quando a
    // condição derivada `pausas-hidratacao` resolve "sim" — `domain/guiao.ts`).
    id: '2026-09-15-pausas-hidratacao',
    aplicar: async () => {
      function aplicarAoSlide(slide: { campos: { campoRef: string }[]; bullets: { texto: string; fraseAdicionalQuandoSim?: unknown }[] } | undefined): boolean {
        if (!slide) return false
        let mudou = false
        if (!slide.campos.some((c) => c.campoRef === 'pausas-hidratacao')) {
          const indice = slide.campos.findIndex((c) => c.campoRef === 'countdown-formacao')
          const posicao = indice === -1 ? slide.campos.length : indice + 1
          slide.campos.splice(posicao, 0, { campoRef: 'pausas-hidratacao' })
          mudou = true
        }
        const bullet = slide.bullets.find((b) => b.texto === 'Relembrar minutos da identificação e formação no túnel')
        if (bullet && !bullet.fraseAdicionalQuandoSim) {
          bullet.fraseAdicionalQuandoSim = {
            condicao: { id: 'pausas-hidratacao', quando: 'sim' },
            frase: 'Relembrar também pausas para hidratação',
          }
          mudou = true
        }
        return mudou
      }

      const guiaoFutebol = await db.guioes.get('guiao-futebol')
      const slideMolde = guiaoFutebol?.slides.find((s) => s.tema === 'Countdown e arbitragem')
      if (guiaoFutebol && aplicarAoSlide(slideMolde)) {
        await db.guioes.update('guiao-futebol', { slides: guiaoFutebol.slides })
      }

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        const slide = jogo.guiaoCongelado.slides.find((s) => s.tema === 'Countdown e arbitragem')
        if (aplicarAoSlide(slide)) await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
      }
    },
  },
  {
    // Pedido do utilizador: 'Substitui "Relembrar também pausas hidratação" por " (e Pausas
    // Hidratação)"' — corrige a frase de `fraseAdicionalQuandoSim` gravada pela migração anterior
    // ('2026-09-15-pausas-hidratacao') em quem já a tivesse corrido. `textoResolvidoBullet`
    // (`domain/guiao.ts`) também deixou de acrescentar um ponto final por conta própria — a frase
    // nova já não precisa (é um parêntesis solto, não uma frase completa).
    id: '2026-09-15-pausas-hidratacao-frase',
    aplicar: async () => {
      const frase = '(e Pausas Hidratação)'
      function corrigirSlide(slide: { bullets: { texto: string; fraseAdicionalQuandoSim?: { frase: string } }[] } | undefined): boolean {
        const bullet = slide?.bullets.find((b) => b.texto === 'Relembrar minutos da identificação e formação no túnel')
        if (!bullet?.fraseAdicionalQuandoSim || bullet.fraseAdicionalQuandoSim.frase === frase) return false
        bullet.fraseAdicionalQuandoSim.frase = frase
        return true
      }

      const guiaoFutebol = await db.guioes.get('guiao-futebol')
      const slideMolde = guiaoFutebol?.slides.find((s) => s.tema === 'Countdown e arbitragem')
      if (guiaoFutebol && corrigirSlide(slideMolde)) {
        await db.guioes.update('guiao-futebol', { slides: guiaoFutebol.slides })
      }

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        const slide = jogo.guiaoCongelado.slides.find((s) => s.tema === 'Countdown e arbitragem')
        if (corrigirSlide(slide)) await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
      }
    },
  },
  {
    // Pedido do utilizador: o bullet 3 de "Apresentação e lema" ("Identificar jogo e breve
    // curiosidade", com o seu `notaAntes` "Vamos então dar início...") passa a ser o bullet 1 de
    // "Abertura da reunião" — os bullets que já lá estavam avançam uma posição. Os campos que
    // identificam o jogo (jornada, competição, visitado, visitante, curiosidade) mudam-se com o
    // bullet, para o início dos campos de "Abertura da reunião" (antes dos de arbitragem) — "dado
    // serem apresentação do jogo". Nos três guiões (futebol, futsal, praia têm o mesmo par de
    // slides; só futebol tem `descricao` no bullet movido, "Um prazer fazer parte da história" —
    // preservada tal como está, o bullet inteiro migra, nunca só o texto).
    id: '2026-09-15-mover-identificar-jogo-para-abertura',
    aplicar: async () => {
      const camposParaMover = ['jornada', 'competicao', 'visitado', 'visitante', 'curiosidade']

      function aplicarAoGuiao(guiao: {
        slides: { tema: string; bullets: { texto: string }[]; campos: { campoRef: string }[] }[]
      }): boolean {
        const apresentacao = guiao.slides.find((s) => s.tema === 'Apresentação e lema')
        const abertura = guiao.slides.find((s) => s.tema === 'Abertura da reunião')
        if (!apresentacao || !abertura) return false

        const indiceBullet = apresentacao.bullets.findIndex((b) => b.texto === 'Identificar jogo e breve curiosidade')
        if (indiceBullet === -1) return false // já migrado, ou o bullet foi entretanto editado/removido

        const [bullet] = apresentacao.bullets.splice(indiceBullet, 1)
        abertura.bullets.unshift(bullet!)

        const camposMovidos = apresentacao.campos.filter((c) => camposParaMover.includes(c.campoRef))
        apresentacao.campos = apresentacao.campos.filter((c) => !camposParaMover.includes(c.campoRef))
        abertura.campos.unshift(...camposMovidos)

        return true
      }

      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (guiao && aplicarAoGuiao(guiao)) await db.guioes.update(guiaoId, { slides: guiao.slides })
      }

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        if (aplicarAoGuiao(jogo.guiaoCongelado)) await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
      }
    },
  },
  {
    // Correção ao ponto anterior (2026-09-15-mover-identificar-jogo-para-abertura): o utilizador
    // esclareceu que os campos jornada/competição/visitado/visitante/curiosidade não são para
    // ficar no painel/coluna normal da apresentação — são para aparecer inline, logo a seguir ao
    // bullet "Identificar jogo e breve curiosidade", entre esse bullet e o seguinte (mecanismo
    // novo, `Bullet.camposApos`, `domain/guiao.ts` — só `ModoApresentacao.tsx` lê isto; a Reunião
    // normal, `EcraReuniao.tsx`, continua a mostrar estes campos na caixa habitual, `slide.campos`
    // fica tal como já estava). A frase "Vamos então dar início à nossa reunião..." (`notaAntes`
    // desse bullet) sai dali e passa a `notaFinal` (mecanismo novo, `Slide.notaFinal`) de
    // "Apresentação e lema", depois do seu último bullet ("Relembrar o lema...") — pedido do
    // utilizador.
    id: '2026-09-15-campos-inline-abertura-e-notafinal-apresentacao',
    aplicar: async () => {
      const NOTA = 'Vamos então dar início à nossa reunião...'
      const camposInline = ['jornada', 'competicao', 'visitado', 'visitante', 'curiosidade']

      function aplicarAoGuiao(guiao: {
        slides: { tema: string; bullets: { texto: string; notaAntes?: string; camposApos?: unknown }[]; notaFinal?: string }[]
      }): boolean {
        const apresentacao = guiao.slides.find((s) => s.tema === 'Apresentação e lema')
        const abertura = guiao.slides.find((s) => s.tema === 'Abertura da reunião')
        if (!apresentacao || !abertura) return false

        const bullet = abertura.bullets.find((b) => b.texto === 'Identificar jogo e breve curiosidade')
        if (!bullet || bullet.camposApos) return false // já migrado, ou o bullet foi entretanto editado/removido

        delete bullet.notaAntes
        bullet.camposApos = camposInline
        apresentacao.notaFinal = NOTA

        return true
      }

      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (guiao && aplicarAoGuiao(guiao)) await db.guioes.update(guiaoId, { slides: guiao.slides })
      }

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        if (aplicarAoGuiao(jogo.guiaoCongelado)) await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
      }
    },
  },
  {
    // Pedido do utilizador: o bullet "Identificar jogo e breve curiosidade" (Abertura da reunião)
    // funde-se com o bullet 1 de "Apresentação e lema" ("Apresentar-me e boas-vindas em nome da
    // FPF") — fica um só bullet 1 em "Apresentação e lema", "Boas-vindas, apresentar-me e
    // identificar o jogo (com breve curiosidade)", com a `descricao` (quando o bullet antigo a
    // tinha — só futebol) e os campos inline (`camposApos`) do bullet antigo. `Bullet.camposApos`
    // muda de forma (`domain/guiao.ts`): de array de ids para array de `{ campoId, larga? }` —
    // `curiosidade` ganha `larga: true` para ocupar a largura de 2 campos na grelha 2 colunas do
    // modo de apresentação, pedido do utilizador ("pode ocupar width de 2 campos"). Os 5 campos
    // (jornada/competição/visitado/visitante/curiosidade) mudam-se de `campos` de "Abertura da
    // reunião" para `campos` de "Apresentação e lema" — sem isto ficavam órfãos, `camposApos` só
    // resolve contra `Slide.campos` do PRÓPRIO slide onde o bullet está. O bullet condicional
    // "Fazer referência a [alguma presença/algum elemento presente]" (`condicao.id ===
    // 'presenca-relevante'`, texto ligeiramente diferente por guião) muda-se também, para o fim de
    // "Apresentação e lema" (bullet 3) — pedido do utilizador.
    id: '2026-09-16-fundir-bullet-identificar-jogo-com-boas-vindas',
    aplicar: async () => {
      const camposInline = [
        { campoId: 'jornada' },
        { campoId: 'competicao' },
        { campoId: 'visitado' },
        { campoId: 'visitante' },
        { campoId: 'curiosidade', larga: true },
      ]
      const idsCamposInline = new Set(camposInline.map((c) => c.campoId))

      function aplicarAoGuiao(guiao: {
        slides: {
          tema: string
          bullets: { texto: string; descricao?: string; condicao?: { id: string }; camposApos?: unknown }[]
          campos: { campoRef: string }[]
        }[]
      }): boolean {
        const apresentacao = guiao.slides.find((s) => s.tema === 'Apresentação e lema')
        const abertura = guiao.slides.find((s) => s.tema === 'Abertura da reunião')
        if (!apresentacao || !abertura) return false

        const indiceIdentificar = abertura.bullets.findIndex((b) => b.texto === 'Identificar jogo e breve curiosidade')
        if (indiceIdentificar === -1) return false // já migrado, ou o bullet foi entretanto editado/removido

        const [bulletIdentificar] = abertura.bullets.splice(indiceIdentificar, 1)
        const boasVindas = apresentacao.bullets.find((b) => b.texto === 'Apresentar-me e boas-vindas em nome da FPF')
        if (boasVindas) {
          boasVindas.texto = 'Boas-vindas, apresentar-me e identificar o jogo (com breve curiosidade)'
          if (bulletIdentificar!.descricao) boasVindas.descricao = bulletIdentificar!.descricao
          boasVindas.camposApos = camposInline
        }

        const indicePresenca = abertura.bullets.findIndex((b) => b.condicao?.id === 'presenca-relevante')
        if (indicePresenca !== -1) {
          const [bulletPresenca] = abertura.bullets.splice(indicePresenca, 1)
          apresentacao.bullets.push(bulletPresenca!)
        }

        const camposMovidos = abertura.campos.filter((c) => idsCamposInline.has(c.campoRef))
        abertura.campos = abertura.campos.filter((c) => !idsCamposInline.has(c.campoRef))
        apresentacao.campos.push(...camposMovidos)

        return true
      }

      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (guiao && aplicarAoGuiao(guiao)) await db.guioes.update(guiaoId, { slides: guiao.slides })
      }

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        if (aplicarAoGuiao(jogo.guiaoCongelado)) await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
      }
    },
  },
  {
    // Pedido do utilizador: troca a ordem do bullet 2 ("Relembrar o lema...") com o bullet 3
    // ("Fazer referência a alguma presença"/"...a algum elemento presente...", condicional a
    // `presenca-relevante`) de "Apresentação e lema" (ponto 326 tinha-os nesta ordem) — fica bullet
    // 2 o condicional, bullet 3 o lema. Troca só as posições dos 2 bullets no array, mantendo
    // intactos todos os seus campos (incluindo a `condicao` do bullet condicional).
    id: '2026-09-16-trocar-ordem-lema-presenca',
    aplicar: async () => {
      function aplicarAoGuiao(guiao: { slides: { tema: string; bullets: { condicao?: { id: string }; texto: string }[] }[] }): boolean {
        const apresentacao = guiao.slides.find((s) => s.tema === 'Apresentação e lema')
        if (!apresentacao) return false

        const indiceLema = apresentacao.bullets.findIndex((b) => b.texto === 'Relembrar o lema "Elevamos o Futebol"')
        const indicePresenca = apresentacao.bullets.findIndex((b) => b.condicao?.id === 'presenca-relevante')
        if (indiceLema === -1 || indicePresenca === -1 || indiceLema > indicePresenca) return false // já trocado, ou bullets entretanto editados/removidos

        const lema = apresentacao.bullets[indiceLema]!
        apresentacao.bullets[indiceLema] = apresentacao.bullets[indicePresenca]!
        apresentacao.bullets[indicePresenca] = lema

        return true
      }

      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (guiao && aplicarAoGuiao(guiao)) await db.guioes.update(guiaoId, { slides: guiao.slides })
      }

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        if (aplicarAoGuiao(jogo.guiaoCongelado)) await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
      }
    },
  },
  {
    // Pedido do utilizador: corrige o texto de `notaFinal` (`Slide.notaFinal`) de "Apresentação e
    // lema" — "Vamos então dar início à nossa reunião..." fazia sentido quando esta frase abria a
    // reunião (antes do ponto 326, quando ainda vinha antes de "Identificar jogo"); agora que o
    // bullet 1 já identifica o jogo logo no início do slide, a frase no fim já não está a "dar
    // início" a nada — passa a "Vamos então voltar ao nosso jogo...".
    id: '2026-09-16-corrigir-frase-notafinal-apresentacao',
    aplicar: async () => {
      const ANTIGA = 'Vamos então dar início à nossa reunião...'
      const NOVA = 'Vamos então voltar ao nosso jogo...'

      function aplicarAoGuiao(guiao: { slides: { tema: string; notaFinal?: string }[] }): boolean {
        const apresentacao = guiao.slides.find((s) => s.tema === 'Apresentação e lema')
        if (!apresentacao || apresentacao.notaFinal !== ANTIGA) return false // já corrigido, ou entretanto editado
        apresentacao.notaFinal = NOVA
        return true
      }

      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (guiao && aplicarAoGuiao(guiao)) await db.guioes.update(guiaoId, { slides: guiao.slides })
      }

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        if (aplicarAoGuiao(jogo.guiaoCongelado)) await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
      }
    },
  },
  {
    // Pedido do utilizador: "Antes de abrirmos a nossa reunião..." (`Bullet.notaAntes`) deve ficar
    // entre o bullet 1 e 2 de "Apresentação e lema" — desde o ponto 327 (troca de ordem lema ↔
    // presença) estava a aparecer entre o bullet 2 e 3 (`notaAntes` do bullet "Relembrar o
    // lema...", agora bullet 3). Sai do bullet do lema e passa a `notaAntes` do bullet condicional
    // "Fazer referência a [alguma presença/algum elemento presente]" (`condicao.id ===
    // 'presenca-relevante'`, agora bullet 2, identificado pela condição — texto ligeiramente
    // diferente por guião).
    id: '2026-09-16-mover-notaantes-antes-de-abrirmos-para-bullet-presenca',
    aplicar: async () => {
      const NOTA = 'Antes de abrirmos a nossa reunião...'

      function aplicarAoGuiao(guiao: {
        slides: { tema: string; bullets: { texto: string; notaAntes?: string; condicao?: { id: string } }[] }[]
      }): boolean {
        const apresentacao = guiao.slides.find((s) => s.tema === 'Apresentação e lema')
        if (!apresentacao) return false

        const lema = apresentacao.bullets.find((b) => b.texto === 'Relembrar o lema "Elevamos o Futebol"')
        const presenca = apresentacao.bullets.find((b) => b.condicao?.id === 'presenca-relevante')
        if (!lema || !presenca || lema.notaAntes !== NOTA) return false // já migrado, ou bullets entretanto editados/removidos

        delete lema.notaAntes
        presenca.notaAntes = NOTA

        return true
      }

      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (guiao && aplicarAoGuiao(guiao)) await db.guioes.update(guiaoId, { slides: guiao.slides })
      }

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        if (aplicarAoGuiao(jogo.guiaoCongelado)) await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
      }
    },
  },
  {
    // Pedido do utilizador: 4 correções de texto juntas — bullet 1 de "Apresentação e lema" troca
    // a ordem das duas partes iniciais ("Boas-vindas, apresentar-me..." → "Apresentar-me,
    // boas-vindas..."); a pergunta que introduz o lema muda de "O que se espera de nós para este
    // desígnio?" para "E o que é que o futebol espera de nós?"; a secção "Apelo:\n-
    // Profissionalismo\n- Fairplay no cumprimento das funções" desaparece, fica só "No cumprimento
    // das nossas funções" (sem negrito, sem bullet próprio — linha simples, tal como "Apelo:" já
    // era); e o slide "Diretor de Campo" (só futebol, os outros dois não têm apanha-bolas/protocolo
    // multibolas) perde o `notaAntes` "Relembrar procedimento reposição multi bolas se for adotado"
    // do bullet "Relembrar comportamento linear".
    id: '2026-09-16-correcoes-texto-apresentacao-lema-diretor-campo',
    aplicar: async () => {
      const TEXTO_ANTIGO = 'Boas-vindas, apresentar-me e identificar o jogo (com breve curiosidade)'
      const TEXTO_NOVO = 'Apresentar-me, boas-vindas e identificar o jogo (com breve curiosidade)'
      const DESCRICAO_ANTIGA =
        'O que se espera de nós para este desígnio?\n- **Respeito**\n- **Ética**\n- **Valores**\n- **Integridade**\nApelo:\n- **Profissionalismo**\n- **Fairplay** no cumprimento das funções'
      const DESCRICAO_NOVA =
        'E o que é que o futebol espera de nós?\n- **Respeito**\n- **Ética**\n- **Valores**\n- **Integridade**\nNo cumprimento das nossas funções'
      const NOTA_ANTIGA = 'Relembrar procedimento reposição multi bolas se for adotado'

      function aplicarAoGuiao(guiao: {
        slides: { tema: string; bullets: { texto: string; descricao?: string; notaAntes?: string }[] }[]
      }): boolean {
        let alterado = false

        const apresentacao = guiao.slides.find((s) => s.tema === 'Apresentação e lema')
        if (apresentacao) {
          const boasVindas = apresentacao.bullets.find((b) => b.texto === TEXTO_ANTIGO)
          if (boasVindas) {
            boasVindas.texto = TEXTO_NOVO
            alterado = true
          }
          const lema = apresentacao.bullets.find((b) => b.descricao === DESCRICAO_ANTIGA)
          if (lema) {
            lema.descricao = DESCRICAO_NOVA
            alterado = true
          }
        }

        const diretorCampo = guiao.slides.find((s) => s.tema === 'Diretor de Campo')
        if (diretorCampo) {
          const bullet = diretorCampo.bullets.find((b) => b.notaAntes === NOTA_ANTIGA)
          if (bullet) {
            delete bullet.notaAntes
            alterado = true
          }
        }

        return alterado
      }

      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (guiao && aplicarAoGuiao(guiao)) await db.guioes.update(guiaoId, { slides: guiao.slides })
      }

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        if (aplicarAoGuiao(jogo.guiaoCongelado)) await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
      }
    },
  },
  {
    // Pedido do utilizador: novo slide "Nota introdutória" entre "Confirmação das Presenças" e
    // "Apresentação e lema" (`ordem: 2.5`, posição só depende do `ordem`, não da posição no
    // array) — só aparece se o delegado escrever uma nota em "Condições do Jogo". Nova `Condicao`
    // `nota-introdutoria` (`seed/condicoes.json`, `capturaTexto: true` — mesmo mecanismo de
    // `presenca-relevante`/`capturaNomes`, mas texto livre em vez de nomes, novo campo
    // `Condicao.capturaTexto`/`CondicaoJogo.texto`). `Slide.notaCondicao` (`domain/guiao.ts`,
    // campo novo) controla a visibilidade do slide E mostra o texto capturado — ao contrário de
    // `Slide.condicao` (nunca esconde em silêncio um "por confirmar"), um slide com
    // `notaCondicao` fica escondido por omissão, só aparece com texto não vazio (pedido explícito
    // do utilizador — o conteúdo do slide É o texto, sem ele não há nada para mostrar). Não
    // precisa de migrar `db.condicoes` — linha nova, semeia sozinha via `importarLinhasEmFalta`; só
    // o slide (dentro de guiões já existentes) precisa de migração.
    id: '2026-09-28-slide-nota-introdutoria',
    aplicar: async () => {
      const NOVO_SLIDE = {
        id: 'nota-introdutoria',
        ordem: 2.5,
        tema: 'Nota introdutória',
        notaCondicao: 'nota-introdutoria',
        bullets: [] as unknown[],
        campos: [] as unknown[],
      }

      function aplicarAoGuiao(guiao: { slides: { id?: string }[] }): boolean {
        if (guiao.slides.some((s) => s.id === 'nota-introdutoria')) return false
        guiao.slides.push(NOVO_SLIDE)
        return true
      }

      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (guiao && aplicarAoGuiao(guiao)) await db.guioes.update(guiaoId, { slides: guiao.slides })
      }

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        if (aplicarAoGuiao(jogo.guiaoCongelado)) await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
      }
    },
  },
  {
    // Bug grave reportado pelo utilizador em jogo real: o slide "Diretor de Comunicação" tinha
    // `condicao: { id: 'diretor-imprensa', quando: 'sim' }` — a MESMA condição que o próprio campo
    // `diretor-imprensa` deriva automaticamente (`campoOrigem`, `seed/condicoes.json`). Como
    // `avaliarCondicao` combina os registos das duas equipas sem distinguir entre elas ("não" só se
    // TODOS os registos existentes forem "não" — `estadoCombinado`, `domain/condicaoJogo.ts`), bastava
    // aceitar uma sugestão (ou marcar à mão) "Ausente" para UMA das equipas, sem a outra ainda
    // respondida, para a condição combinada resolver "não" — e o slide inteiro desaparecia da
    // Reunião, mesmo tendo bullets sobre credenciação da comunicação social, ações promocionais,
    // MVP e flash interview que continuam a ser relevantes com ou sem diretor de comunicação de um
    // dos clubes. Nunca devia ter tido `condicao` nenhuma — removida nos três guiões (molde e jogos
    // já criados, incluindo os já em curso, para o bug parar de acontecer imediatamente nesses
    // jogos). O nome (`pessoa.campoOrigem: 'diretor-imprensa'`) já trata sozinho de mostrar "—"/nada
    // por equipa sem diretor, sem precisar de esconder o slide todo.
    id: '2026-09-29-remover-condicao-slide-diretor-comunicacao',
    aplicar: async () => {
      function aplicarAoGuiao(guiao: { slides: { tema: string; condicao?: { id: string } }[] }): boolean {
        const slide = guiao.slides.find((s) => s.tema === 'Diretor de Comunicação')
        if (!slide?.condicao || slide.condicao.id !== 'diretor-imprensa') return false
        delete slide.condicao
        return true
      }

      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (guiao && aplicarAoGuiao(guiao)) await db.guioes.update(guiaoId, { slides: guiao.slides })
      }

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        if (aplicarAoGuiao(jogo.guiaoCongelado)) await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
      }
    },
  },
  {
    // Pedido do utilizador: "Na liga placard e liga feminina placard não há troféu de mvp... retira
    // o mvp dessas competições, os procedimentos de pedir troféu também" — os campos universais
    // (`Campo.universal`, aparecem em "Procedimentos" nos Pendentes de QUALQUER jogo, independente
    // de `Competicao.camposObrigatorios`) `mvp` ("Receber SMS do MVP") e `pedir-trofeu` ("Pedir
    // troféu") nunca tiveram `competicoes` definido — apareciam sempre, em qualquer competição,
    // mesmo nas duas de futsal sem troféu de MVP nenhum (a condição "Jogo com MVP" nem chega a ser
    // perguntada em "Condições do Jogo" para jogos de futsal — o guião de futsal não a referencia —
    // por isso fica sempre "indeterminado", que nunca esconde, regra 7). `mvp` só está mesmo
    // amarrado como campo obrigatório em `Competicao.camposObrigatorios` de `liga-3-placard` e
    // `liga-bpi` (`seed/competicoes.json`) — usada essa mesma lista como o `competicoes` dos dois
    // campos universais, para os Procedimentos só aparecerem onde o MVP é mesmo uma coisa real.
    id: '2026-09-29-restringir-mvp-a-competicoes-com-trofeu',
    aplicar: async () => {
      const COMPETICOES_COM_MVP = ['liga-3-placard', 'liga-bpi']

      const mvp = await db.campos.get('mvp')
      if (mvp && !mvp.competicoes) {
        await db.campos.update('mvp', { competicoes: COMPETICOES_COM_MVP })
      }

      const pedirTrofeu = await db.campos.get('pedir-trofeu')
      if (pedirTrofeu && !pedirTrofeu.competicoes) {
        await db.campos.update('pedir-trofeu', { competicoes: COMPETICOES_COM_MVP })
      }
    },
  },
  {
    // Mais correções pedidas pelo utilizador, mesmo âmbito do ponto anterior (Liga Placard (Futsal)
    // e Liga Feminina Placard): "Levar o árbitro a testar o VAR" era outro Procedimento universal
    // (`Campo.universal`) sem `competicoes`, gerido pela condição `var` (futebol) — como o guião de
    // futsal nunca pergunta "Jogo com VAR" (só "Jogo com VR", condição `vr`, já usada no guião de
    // futsal), este Procedimento ficava sempre pendente também nestas duas, com o termo errado
    // ("VAR" em vez de "VR"). Restringido às 6 competições de futebol (`desporto: 'futebol'` em
    // `seed/competicoes.json` — sinal objetivo, não presumido) + novo Procedimento irmão
    // `levar-arbitro-testar-vr` (linha nova, semeia sozinha por `importarLinhasEmFalta`, sem
    // precisar de migração própria), gerido pela condição `vr`, restrito às duas competições de
    // futsal. Mesma coisa para "Como foi o comportamento dos apanha-bolas..." — pedido do
    // utilizador para tirar destas duas competições, sem questionar as restantes (aplica-se sempre
    // a todas as outras, futebol e futebol de praia, como já era).
    id: '2026-09-29-restringir-var-e-apanha-bolas-liga-placard-futsal',
    aplicar: async () => {
      const COMPETICOES_FUTEBOL = ['liga-3-placard', 'liga-bpi', 'liga-next-gen', 'campeonato-portugal', 'taca-portugal-gt', 'cn-sub-17-i-divisao']
      const COMPETICOES_SEM_LIGA_PLACARD_FUTSAL = [
        'liga-3-placard',
        'liga-bpi',
        'liga-next-gen',
        'campeonato-elite',
        'campeonato-portugal',
        'taca-portugal-gt',
        'cn-sub-17-i-divisao',
      ]

      const testarVar = await db.campos.get('levar-arbitro-testar-var')
      if (testarVar && !testarVar.competicoes) {
        await db.campos.update('levar-arbitro-testar-var', { competicoes: COMPETICOES_FUTEBOL })
      }

      const comportamentoApanhaBolas = await db.campos.get('comportamento-apanha-bolas')
      if (comportamentoApanhaBolas && !comportamentoApanhaBolas.competicoes) {
        await db.campos.update('comportamento-apanha-bolas', { competicoes: COMPETICOES_SEM_LIGA_PLACARD_FUTSAL })
      }
    },
  },
  {
    // Pedido do utilizador: no slide "Gestor de Segurança" (futsal e futebol de praia — o guião de
    // futebol já tinha texto diferente, "Sob castigo disciplinar NÃO podem aceder ao recinto
    // desportivo", não mexido), o bullet "Jogadores sob castigo disciplinar NÃO podem aceder à zona
    // técnica e elementos técnicos NÃO podem estar no recinto desportivo" passa a "Elementos sob
    // castigo disciplinar NÃO podem aceder à zona técnica". Toca `db.guioes` (molde, futsal e
    // futebol-praia) e `db.jogos` (guiaoCongelado de jogos já criados com esse guião, mesmo padrão
    // dos pontos 2026-08-07-protocolo-multibolas-jogos-existentes e diretor-imprensa) — procura pelo
    // `texto` antigo em qualquer slide (não assume que é sempre "Gestor de Segurança", robusto a
    // reordenação), só substitui se ainda for exatamente o texto antigo.
    id: '2026-09-29-castigo-disciplinar-zona-tecnica',
    aplicar: async () => {
      const TEXTO_ANTIGO =
        'Jogadores sob castigo disciplinar NÃO podem aceder à zona técnica e elementos técnicos NÃO podem estar no recinto desportivo'
      const TEXTO_NOVO = 'Elementos sob castigo disciplinar NÃO podem aceder à zona técnica'

      for (const guiaoId of ['guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (!guiao) continue

        let mudou = false
        for (const slide of guiao.slides) {
          const bullet = slide.bullets.find((b) => b.texto === TEXTO_ANTIGO)
          if (bullet) {
            bullet.texto = TEXTO_NOVO
            mudou = true
          }
        }
        if (mudou) await db.guioes.update(guiaoId, { slides: guiao.slides })
      }

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        let mudou = false
        for (const slide of jogo.guiaoCongelado.slides) {
          const bullet = slide.bullets.find((b) => b.texto === TEXTO_ANTIGO)
          if (bullet) {
            bullet.texto = TEXTO_NOVO
            mudou = true
          }
        }
        if (mudou) await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
      }
    },
  },
  {
    // Pedido do utilizador, só para a apresentação da reunião mas feito no próprio guião (o bullet
    // aparece igual na Reunião normal, mesmo mecanismo): quando não há ações promocionais / media, o
    // bullet associado não pode desaparecer, tem de dizer explicitamente que não estão previstas.
    // Ações promocionais já tinham uma variante `quando: 'nao'` ("Não vão existir ações
    // promocionais") — só muda o texto. Media só tinha a variante `quando: 'sim'` — acrescenta-se
    // uma variante `quando: 'nao'` ("Não estão previstas atividades media"), logo a seguir à de
    // "sim", dentro do slide "Diretor de Comunicação". Toca `db.guioes` e `db.jogos`
    // (`guiaoCongelado`) — texto trocado só se ainda for exatamente o antigo (nunca sobrescreve
    // edição do utilizador); bullet novo só se ainda não houver nenhum com a condição `flash`=não.
    id: '2026-10-10-bullets-sem-acoes-promocionais-e-sem-media',
    aplicar: async () => {
      const TEXTO_ANTIGO = 'Não vão existir ações promocionais'
      const TEXTO_NOVO = 'Não estão previstas ações promocionais'
      const TEXTO_SEM_MEDIA = 'Não estão previstas atividades media'

      function aplicarAosSlides(slides: Slide[]): boolean {
        const slide = slides.find((s) => s.tema === 'Diretor de Comunicação')
        if (!slide) return false

        let mudou = false
        for (const bullet of slide.bullets) {
          if (bullet.texto === TEXTO_ANTIGO) {
            bullet.texto = TEXTO_NOVO
            mudou = true
          }
        }

        const jaTemSemMedia = slide.bullets.some((b) => b.condicao?.id === 'flash' && b.condicao.quando === 'nao')
        if (!jaTemSemMedia) {
          const novo = { texto: TEXTO_SEM_MEDIA, condicao: { id: 'flash', quando: 'nao' as const } }
          const indiceSim = slide.bullets.findIndex((b) => b.condicao?.id === 'flash' && b.condicao.quando === 'sim')
          if (indiceSim === -1) slide.bullets.push(novo)
          else slide.bullets.splice(indiceSim + 1, 0, novo)
          mudou = true
        }
        return mudou
      }

      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (!guiao) continue
        if (aplicarAosSlides(guiao.slides)) await db.guioes.update(guiaoId, { slides: atribuirIdsBullets(guiao.slides) })
      }

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        if (aplicarAosSlides(jogo.guiaoCongelado.slides)) {
          await db.jogos.update(jogo.id, {
            guiaoCongelado: { ...jogo.guiaoCongelado, slides: atribuirIdsBullets(jogo.guiaoCongelado.slides) },
          })
        }
      }
    },
  },
  {
    // Complemento ao ponto anterior (`2026-09-29-castigo-disciplinar-zona-tecnica`): o guião de
    // futebol tinha uma frase diferente ("Sob castigo disciplinar NÃO podem aceder ao recinto
    // desportivo"), que o utilizador também pediu para corrigir — mesmo texto novo dos outros dois.
    // Toca `db.guioes` e `db.jogos` (`guiaoCongelado`), só substitui se ainda for exatamente o antigo.
    id: '2026-10-10-castigo-disciplinar-zona-tecnica-futebol',
    aplicar: async () => {
      const TEXTO_ANTIGO = 'Sob castigo disciplinar NÃO podem aceder ao recinto desportivo'
      const TEXTO_NOVO = 'Elementos sob castigo disciplinar NÃO podem aceder à zona técnica'

      function aplicarAosSlides(slides: Slide[]): boolean {
        let mudou = false
        for (const slide of slides) {
          for (const bullet of slide.bullets) {
            if (bullet.texto === TEXTO_ANTIGO) {
              bullet.texto = TEXTO_NOVO
              mudou = true
            }
          }
        }
        return mudou
      }

      const guiao = await db.guioes.get('guiao-futebol')
      if (guiao && aplicarAosSlides(guiao.slides)) await db.guioes.update('guiao-futebol', { slides: guiao.slides })

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        if (aplicarAosSlides(jogo.guiaoCongelado.slides)) {
          await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
        }
      }
    },
  },
  {
    // Pedido do utilizador, slide "Diretor de Campo" (só futebol): descrição nova por baixo do
    // bullet "N.º de apanha-bolas" e descrição do "Protocolo multibolas" (`textoAlternativo` do
    // bullet "Relembrar comportamento linear") trocada. Toca `db.guioes` e `db.jogos`
    // (`guiaoCongelado`), mesmo padrão dos pontos 340-342; só escreve se o bullet ainda não tiver
    // descrição / se a descrição ainda for exatamente a antiga (nunca sobrescreve edição do utilizador).
    id: '2026-10-10-descricoes-diretor-campo-apanha-bolas',
    aplicar: async () => {
      const DESCRICAO_APANHA_BOLAS = 'Relembrar que devem adotar um comportamento similar nas reposições das bolas durante todo o jogo'
      const DESCRICAO_MULTIBOLAS_ANTIGA = 'Relembrar o procedimento'
      const DESCRICAO_MULTIBOLAS_NOVA = 'Alguma dúvida, esclareço procedimento após reunião'

      function aplicarAosSlides(slides: Slide[]): boolean {
        const slide = slides.find((s) => s.tema === 'Diretor de Campo')
        if (!slide) return false

        let mudou = false
        const apanhaBolas = slide.bullets.find((b) => b.texto === 'N.º de apanha-bolas')
        if (apanhaBolas && !apanhaBolas.descricao) {
          apanhaBolas.descricao = DESCRICAO_APANHA_BOLAS
          mudou = true
        }
        for (const bullet of slide.bullets) {
          if (bullet.textoAlternativo?.descricao === DESCRICAO_MULTIBOLAS_ANTIGA) {
            bullet.textoAlternativo.descricao = DESCRICAO_MULTIBOLAS_NOVA
            mudou = true
          }
        }
        return mudou
      }

      const guiao = await db.guioes.get('guiao-futebol')
      if (guiao && aplicarAosSlides(guiao.slides)) await db.guioes.update('guiao-futebol', { slides: guiao.slides })

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        if (aplicarAosSlides(jogo.guiaoCongelado.slides)) {
          await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
        }
      }
    },
  },
  {
    // Reformulação, pedida pelo utilizador logo a seguir, da descrição do "Protocolo multibolas"
    // posta pela migração anterior (`2026-10-10-descricoes-diretor-campo-apanha-bolas`). Só
    // substitui se ainda for exatamente a descrição dessa migração (nunca sobrescreve edição do
    // utilizador); `db.guioes` + `db.jogos` (`guiaoCongelado`).
    id: '2026-10-10-descricao-protocolo-multibolas-reformulada',
    aplicar: async () => {
      const ANTIGA = 'Alguma dúvida, esclareço procedimento após reunião'
      const NOVA = 'Em caso de alguma dúvida, terei todo o gosto em esclarecer após a reunião'

      function aplicarAosSlides(slides: Slide[]): boolean {
        let mudou = false
        for (const slide of slides) {
          for (const bullet of slide.bullets) {
            if (bullet.textoAlternativo?.descricao === ANTIGA) {
              bullet.textoAlternativo.descricao = NOVA
              mudou = true
            }
          }
        }
        return mudou
      }

      const guiao = await db.guioes.get('guiao-futebol')
      if (guiao && aplicarAosSlides(guiao.slides)) await db.guioes.update('guiao-futebol', { slides: guiao.slides })

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        if (aplicarAosSlides(jogo.guiaoCongelado.slides)) {
          await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
        }
      }
    },
  },
  {
    // Pedido do utilizador: 6.º bullet no slide "Delegados ao jogo" (só o guião de futebol, que é
    // o único com 5 bullets). Toca `db.guioes` e `db.jogos` (`guiaoCongelado`); só acrescenta se o
    // bullet ainda não existir, e `atribuirIdsBullets` dá-lhe o id estável.
    id: '2026-10-23-bullet-substituicao-extra-concussao-delegados',
    aplicar: async () => {
      const TEXTO = 'Relembrar procedimento da substituição extra por concussão (+ 1 substituição para ambas as equipas)'

      function aplicarAosSlides(slides: Slide[]): boolean {
        const slide = slides.find((s) => s.tema === 'Delegados ao jogo')
        if (!slide || slide.bullets.some((b) => b.texto === TEXTO)) return false
        slide.bullets.push({ texto: TEXTO })
        return true
      }

      const guiao = await db.guioes.get('guiao-futebol')
      if (guiao && aplicarAosSlides(guiao.slides)) await db.guioes.update('guiao-futebol', { slides: atribuirIdsBullets(guiao.slides) })

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        if (aplicarAosSlides(jogo.guiaoCongelado.slides)) {
          await db.jogos.update(jogo.id, {
            guiaoCongelado: { ...jogo.guiaoCongelado, slides: atribuirIdsBullets(jogo.guiaoCongelado.slides) },
          })
        }
      }
    },
  },
  {
    // Competição nova "CN Futsal 2ª Divisão" (`cn-futsal-2-divisao`), em tudo igual à Liga Placard
    // (Futsal): a competição em si chega por `importarLinhasEmFalta` (linha nova de topo), mas as
    // listas de ids de competição que vivem dentro de linhas já semeadas — `competicoes` dos
    // campos e `competicoes`/`excluirCompeticoes` do BOJ — só se atualizam aqui. Acrescenta o id
    // novo a toda a lista que já inclua `liga-placard-futsal` (nunca remove nada, idempotente,
    // preserva edições do utilizador).
    id: '2026-11-03-cn-futsal-2-divisao-listas-de-competicoes',
    aplicar: async () => {
      const ORIGEM = 'liga-placard-futsal'
      const NOVA = 'cn-futsal-2-divisao'
      const CHAVES = new Set(['competicoes', 'excluirCompeticoes'])

      function percorrer(no: unknown): boolean {
        if (Array.isArray(no)) return no.reduce<boolean>((mudou, item) => percorrer(item) || mudou, false)
        if (typeof no !== 'object' || no === null) return false
        let mudou = false
        for (const [chave, valor] of Object.entries(no)) {
          if (CHAVES.has(chave) && Array.isArray(valor) && valor.includes(ORIGEM) && !valor.includes(NOVA)) {
            valor.splice(valor.indexOf(ORIGEM) + 1, 0, NOVA)
            mudou = true
          } else if (percorrer(valor)) {
            mudou = true
          }
        }
        return mudou
      }

      for (const campo of await db.campos.toArray()) {
        if (percorrer(campo)) await db.campos.put(campo)
      }

      const boj = await db.configuracoesRelatorio.get('boletim-organizacao-jogo')
      if (boj && percorrer(boj.dadosFicheiro)) {
        await db.configuracoesRelatorio.update('boletim-organizacao-jogo', { dadosFicheiro: boj.dadosFicheiro })
      }
    },
  },
  {
    // Pergunta nova no pré-jogo, junto do Policiamento: "Em caso de alteração de ordem pública,
    // para onde se deve dirigir a equipa de arbitragem?" (`ordem-publica-destino-arbitragem`, texto
    // livre, não vai para BOJ nem RO). O campo em si e a associação ao bullet (`destaquesBulletGuiao`)
    // chegam pelo import de seed (linhas novas); aqui entra nos três guiões já semeados e nos
    // `guiaoCongelado` dos jogos já criados: o campo no slide da Força Policial, logo a seguir ao
    // Policiamento, e `textoQuandoPreenchido` no bullet "Alteração de ordem pública, equipa de
    // arbitragem?" — sem resposta o bullet fica exatamente como estava. Idempotente, só acrescenta.
    id: '2026-11-30-ordem-publica-destino-arbitragem',
    aplicar: async () => {
      const CAMPO_ID = 'ordem-publica-destino-arbitragem'
      const TEXTO_BULLET = 'Alteração de ordem pública, equipa de arbitragem?'
      const PERGUNTA = 'Em caso de alteração de ordem pública, para onde se deve dirigir a equipa de arbitragem?'

      function aplicarAosSlides(slides: Slide[]): boolean {
        const slide = slides.find((s) => s.campos.some((c) => c.campoRef === 'policiamento-obrigatorio'))
        if (!slide) return false

        let mudou = false
        if (!slide.campos.some((c) => c.campoRef === CAMPO_ID)) {
          const indicePoliciamento = slide.campos.findIndex((c) => c.campoRef === 'policiamento-obrigatorio')
          slide.campos.splice(indicePoliciamento + 1, 0, { campoRef: CAMPO_ID })
          mudou = true
        }
        for (const bullet of slide.bullets) {
          if (bullet.texto === TEXTO_BULLET && !bullet.textoQuandoPreenchido) {
            bullet.textoQuandoPreenchido = { campoId: CAMPO_ID, texto: PERGUNTA }
            mudou = true
          }
        }
        return mudou
      }

      for (const guiaoId of ['guiao-futebol', 'guiao-futsal', 'guiao-futebol-praia']) {
        const guiao = await db.guioes.get(guiaoId)
        if (guiao && aplicarAosSlides(guiao.slides)) await db.guioes.update(guiaoId, { slides: guiao.slides })
      }

      const jogos = await db.jogos.toArray()
      for (const jogo of jogos) {
        if (aplicarAosSlides(jogo.guiaoCongelado.slides)) {
          await db.jogos.update(jogo.id, { guiaoCongelado: jogo.guiaoCongelado })
        }
      }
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
