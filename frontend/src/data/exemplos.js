// Textos de exemplo (RF19) para testar o EstudaIA sem enviar material próprio.
// Escritos pelo time; ficam estáticos no front-end e não consomem cota da IA até o usuário clicar em gerar.
export const EXEMPLOS = [
  {
    id: 'revolucao-industrial',
    titulo: 'História: a Revolução Industrial',
    texto: `A Revolução Industrial foi o conjunto de transformações técnicas, econômicas e sociais que começou na Inglaterra na segunda metade do século XVIII. Seu marco principal foi a substituição da produção artesanal e manufatureira pela produção mecanizada em fábricas.

Vários fatores explicam o pioneirismo inglês. O país havia acumulado capital com o comércio colonial, tinha grandes reservas de carvão mineral e ferro e contava com mão de obra disponível nas cidades. Essa mão de obra veio em grande parte do campo, por causa dos cercamentos, processo em que terras de uso comum foram cercadas e transformadas em propriedades privadas, expulsando camponeses.

A máquina a vapor, aperfeiçoada por James Watt por volta de 1769, tornou-se o símbolo do período. Ela passou a mover teares na indústria têxtil, que foi o primeiro setor a se mecanizar, e depois locomotivas e navios, o que barateou o transporte de mercadorias.

As consequências sociais foram profundas. As cidades cresceram rapidamente e sem planejamento, e os operários enfrentavam jornadas de até 16 horas, salários baixos e condições insalubres. Mulheres e crianças também trabalhavam nas fábricas, recebendo ainda menos. Em reação, surgiram os primeiros movimentos operários: o ludismo, cujos participantes quebravam máquinas, e o cartismo, que reivindicava direitos políticos, como o voto para os trabalhadores. Com o tempo, organizaram-se as trade unions, precursoras dos sindicatos.

Costuma-se dividir o processo em fases. A Primeira Revolução Industrial (cerca de 1760 a 1850) baseou-se no carvão, no ferro e no vapor. A Segunda (a partir de 1870) trouxe a eletricidade, o petróleo, o aço e a produção em série, e se espalhou por países como Estados Unidos, Alemanha e Japão.`,
  },
  {
    id: 'fotossintese',
    titulo: 'Biologia: fotossíntese',
    texto: `A fotossíntese é o processo pelo qual plantas, algas e algumas bactérias produzem matéria orgânica a partir de gás carbônico e água, usando a energia da luz. É a base da maior parte das cadeias alimentares e a principal fonte do oxigênio presente na atmosfera.

Nas plantas, a fotossíntese ocorre nos cloroplastos, organelas presentes principalmente nas células das folhas. Os cloroplastos contêm clorofila, um pigmento verde que absorve sobretudo a luz azul e a vermelha e reflete a verde, por isso as folhas têm essa cor.

O processo tem duas etapas. Na fase clara, também chamada de fase fotoquímica, que acontece nos tilacoides, a energia luminosa é captada pela clorofila. Ocorre a fotólise da água, isto é, a quebra das moléculas de água, que libera oxigênio, e são produzidos ATP e NADPH, moléculas que armazenam energia.

Na fase escura, ou fase química, que acontece no estroma do cloroplasto, ocorre o ciclo de Calvin. Nele, o gás carbônico é fixado e, com a energia do ATP e do NADPH, transformado em glicose. Apesar do nome, a fase escura não precisa de escuridão: ela apenas não depende diretamente da luz.

A equação geral simplificada é: 6 CO2 + 6 H2O + luz → C6H12O6 + 6 O2. A velocidade da fotossíntese depende de fatores como a intensidade luminosa, a concentração de gás carbônico e a temperatura. Até certo ponto, aumentar esses fatores acelera o processo; acima de um limite, a taxa se estabiliza ou cai, como acontece com temperaturas muito altas, que prejudicam as enzimas.`,
  },
  {
    id: 'pilhas-filas',
    titulo: 'Computação: pilhas e filas',
    texto: `Pilhas e filas são estruturas de dados lineares usadas para organizar elementos de acordo com a ordem em que entram e saem. A diferença entre elas está justamente na política de remoção.

A pilha segue a política LIFO (last in, first out): o último elemento inserido é o primeiro a ser removido, como em uma pilha de pratos. As operações básicas são push, que insere um elemento no topo, pop, que remove o elemento do topo, e peek (ou top), que consulta o topo sem removê-lo. Pilhas são usadas no controle de chamadas de funções em programas (a pilha de execução), no recurso de desfazer de editores de texto e na verificação de parênteses balanceados em expressões.

A fila segue a política FIFO (first in, first out): o primeiro elemento inserido é o primeiro a ser removido, como em uma fila de banco. As operações básicas são enqueue, que insere no final, e dequeue, que remove do início. Filas aparecem no escalonamento de processos em sistemas operacionais, em filas de impressão e na busca em largura em grafos.

Ambas podem ser implementadas com vetores (arrays) ou listas encadeadas. Com vetor, o acesso é simples, mas o tamanho pode ser limitado; em filas, costuma-se usar um vetor circular para reaproveitar as posições liberadas no início. Com lista encadeada, o tamanho cresce conforme a necessidade, ao custo de memória extra para os ponteiros. Em implementações adequadas, as operações de inserção e remoção têm complexidade O(1), ou seja, tempo constante, independentemente da quantidade de elementos.

Uma variação comum é a fila de prioridade, em que cada elemento tem uma prioridade e sai primeiro o de maior prioridade, e não o mais antigo. Ela costuma ser implementada com uma estrutura chamada heap.`,
  },
];
