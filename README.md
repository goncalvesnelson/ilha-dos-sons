# Ilha dos Sons

[Jogar no navegador](https://goncalvesnelson.github.io/ilha-dos-sons/)

Jogo de iniciação musical para crianças dos 5 aos 6 anos. Abre o mapa e toca num animal. Cada jogo começa com um exemplo. O botão com a seta circular repete a pergunta. O ponto de interrogação repete a demonstração.

## Para famílias e educadores

O jogo começa no nível médio. A roda dentada permite escolher um nível para cada jogo, ativar dicas e escolher 3, 5 ou 7 perguntas. O altifalante liga ou desliga as instruções faladas. Os exemplos musicais continuam audíveis.

| Jogo | Fácil | Médio | Difícil |
| --- | --- | --- | --- |
| Grave ou agudo | 12 semitons | 7 semitons | 4 semitons |
| Lento ou rápido | Relação de 2 entre velocidades | 1,5 | 1,35 |
| Instrumentos | Piano e tambor | Acrescenta flauta | Acrescenta violino |
| Ritmo | 2 batidas | 3 batidas, primeiro regulares | 4 batidas com intervalos diferentes |
| Ouvido musical | 1 a 2 notas | 2 a 3 notas | 3 a 4 notas |

Em **Ritmo**, a criança escolhe quando começa. Pode tocar um pouco mais depressa ou mais devagar se mantiver as proporções entre as batidas. Experimentem também bater palmas juntos.

Em **Ouvido musical**, comparem dois exemplos. Primeiro muda apenas a altura. Depois muda apenas a duração. A terceira pergunta junta as duas propriedades. Em qualquer pergunta os exemplos podem ser iguais.

Em **A minha banda**, escolham quem toca e alterem a velocidade. Experimentem tirar um instrumento e descobrir que som desapareceu.

Cada ronda completa dá uma estrela ao respetivo jogo. Podem repetir as perguntas sem perder estrelas. O nível só muda quando alguém altera as definições. Ajustem a dificuldade à criança. Estes valores são escolhas de desenho e ainda precisam de testes com crianças.

## Referências pedagógicas

- A [Direção-Geral da Educação](https://www.dge.mec.pt/ocepe/index.php/node/46) liga a escuta, a interpretação e a criação musical no pré-escolar.
- O [regulamento de seleção do 1.º ano de Braga, 2026/27, ponto 2.7](https://drive.google.com/file/d/1J7BIzZqqLguzqmgMlBYVM-s4s0Z1FMDX/view) distingue altura, duração e a combinação das duas. Os exercícios são originais. O jogo não reproduz nem prevê o resultado da prova.
- [Stalinski, Schellenberg e Trehub](https://sites.utm.utoronto.ca/sites/sites.utm.utoronto.ca.glenn_website/files/download/StalinskiJASA2008.pdf) estudaram como as crianças distinguem mudanças de altura. A demonstração associa o movimento à direção da mudança.
- [Drake](https://pubmed.ncbi.nlm.nih.gov/2756070/) estudou a reprodução de ritmos por crianças de 5 e 7 anos. O nível médio começa com intervalos iguais e introduz uma pausa.
- A [pesquisa de Paint Pot Pictures](https://github.com/ricardobcl/paint-pot-pictures/blob/main/docs/research.md) inspirou as posições fixas, os exemplos visuais e as rondas curtas.

## Utilização no iPad

Abre o jogo no Safari com ligação à internet e deixa carregar os recursos antes de jogar sem rede. Para um acesso direto, usa **Partilhar → Adicionar ao ecrã principal**. Abre também esse atalho com rede na primeira utilização.

As instruções usam a síntese de voz do navegador em português de Portugal. A disponibilidade da voz sem rede depende do dispositivo. O navegador pode remover os recursos guardados se precisar de espaço.

O jogo guarda as estrelas e as preferências no navegador. Não pede microfone, nome ou conta. Não inclui publicidade nem ferramentas de análise. O [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection) gere os registos de acesso do alojamento.

## Desenvolvimento

O site usa HTML, CSS e JavaScript sem compilação. O GitHub Pages serve a raiz de `main`. Ao mudar recursos, atualiza a versão da cache em `sw.js`.

Usa Node, TypeScript e Playwright instalados no ambiente. Para os testes de interface, o Playwright precisa do WebKit e do Chrome Headless Shell.

```sh
python3 -m http.server 8189 --bind 127.0.0.1
```

Noutro terminal, na raiz do projeto, executa os testes e as verificações.

```sh
node --test tests/music.test.mjs
node --check sw.js
tsc --noEmit --allowJs --checkJs --strict --target es2022 --module esnext game.js music.js
NODE_PATH="$(npm root -g)" node tests/play.cjs
```

## Créditos

- Ilustrações originais criadas com a ferramenta de geração de imagens da OpenAI.
- [Fredoka](https://github.com/google/fonts/tree/main/ofl/fredoka), [SIL Open Font License 1.1](assets/OFL.txt).
- Gravações da [Versilian Studios Chamber Orchestra Community Edition](https://github.com/sgossner/VSCO-2-CE), [CC0](https://github.com/sgossner/VSCO-2-CE/blob/master/LICENSE). O jogo usa excertos normalizados em MP3 de [piano](https://github.com/sgossner/VSCO-2-CE/blob/master/Keys/Upright%20Nr1/UR1_C4_mf_RR1.wav), [flauta](https://github.com/sgossner/VSCO-2-CE/blob/master/Woodwinds/Flute/susvib/LDFlute_susvib_C4_v1_1.wav), [violino](https://github.com/sgossner/VSCO-2-CE/blob/master/Strings/Solo%20Violin/Arco%20Vib/LLVln_ArcoVib_C4_f.wav) e [tambor](https://github.com/sgossner/VSCO-2-CE/blob/master/Percussion/Snare2-HitNS_v5_rr1_Sum.wav).
