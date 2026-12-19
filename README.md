# Rota Fria

[**Abrir o simulador**](https://arthurfred-dev.github.io/rota-fria/) · [Motor em Zig](src/route.zig) · [Interface de linha de comando](src/cli.zig)

Uma van refrigerada precisa coletar cinco pedidos e entregá-los antes dos respectivos prazos. Ela sai vazia às 08:00, tem espaço limitado e só pode cruzar o canal por três pontes. Em que ordem deve visitar as dez paradas para voltar à base o mais cedo possível?

**English** · An exact pickup-and-delivery solver with time windows, precedence and capacity constraints. A Zig core powers both a native JSON CLI and a WebAssembly simulator. Compare subset dynamic programming with nearest-neighbor routing on an editable city grid.

[![Planejador de rotas com um mapa da cidade fictícia de Porto Claro, dez paradas e o itinerário detalhado](docs/planejador.png)](https://arthurfred-dev.github.io/rota-fria/)

## Três experimentos

| Cenário | Resultado com as configurações originais |
| --- | --- |
| Turno da manhã | A solução ótima retorna às **10:32**. A escolha da parada mais próxima retorna às **11:00**. As duas cumprem os prazos. |
| Coleta urgente | A estratégia gulosa termina dez minutos antes, mas perde duas janelas de atendimento. A solução ótima cumpre todas. |
| Prazo inviável | Nenhuma ordem atende às restrições. O mapa exibe a alternativa gulosa e identifica os atrasos. |

Arraste um círculo no mapa ou selecione a parada no itinerário para editar sua posição e seus horários. O número identifica a ordem da visita, a letra identifica o pedido e a coluna **Carga** mostra quantas caixas restam no veículo após cada atendimento. Use + para ampliar o mapa, arraste o fundo para explorar a cidade e use o botão central de zoom para voltar à visão geral. O botão ao lado da capacidade restaura o cenário.

## Modelo e algoritmo

O motor mede o tempo em minutos inteiros desde as 08:00. Cada quadra leva um minuto e cada visita leva quatro. O veículo pode esperar se chegar cedo. A janela limita o **início** do atendimento e inclui os dois extremos. Cada coleta ocupa uma unidade até a entrega da mesma letra.

A distância entre duas paradas na mesma margem é a distância de Manhattan. Em margens opostas, o motor compara os desvios pelas pontes nas linhas 3, 10 e 17. A malha permite atravessar uma parada sem atendê-la.

1. **Estado.** Para cada conjunto de paradas visitadas e cada última parada, o algoritmo guarda o menor horário de término e o predecessor. Uma máscara de bits identifica o conjunto. A carga é a diferença entre quantas coletas e entregas já ocorreram.
2. **Transição.** São elegíveis coletas com espaço disponível e entregas já coletadas. O início é o maior valor entre a chegada e a abertura da janela. O algoritmo descarta transições que perderiam o prazo.
3. **Dominância.** Dois caminhos no mesmo estado têm carga, localização e tarefas restantes idênticas. O que terminou antes pode esperar até o horário do outro. Assim, basta reter o término mais cedo.
4. **Retorno.** A melhor solução minimiza o término da última visita mais o percurso de volta. Se nenhum estado completo for alcançável, o resultado é inviável.

Para `n` paradas, a tabela usa `O(n · 2ⁿ)` de memória e o cálculo leva `O(n² · 2ⁿ)` no pior caso. O motor possui armazenamento fixo para dez paradas. A alternativa do vizinho mais próximo usa a distância para escolher a próxima parada elegível e registra os atrasos sem descartar a rota.

## Executar com Zig 0.13.0

Na raiz do repositório, rode os testes e experimente a [entrada de exemplo](example.json). A CLI nativa e o navegador usam as mesmas rotinas de cálculo.

```sh
zig fmt --check src
zig test src/cli.zig
zig run src/cli.zig -- example.json
```

O JSON aceita `scenario` (0, 1 ou 2), `capacity` (1 a 5) e `changes` para alterar os parâmetros originais. Os IDs pares de 0 a 8 representam as coletas A a E. O ímpar seguinte representa a entrega correspondente. Use coordenadas X de 0 a 32, exceto 15 a 17, e Y de 0 a 20. Os campos `open` e `close` contam minutos a partir das 08:00. O arquivo de exemplo move a coleta A uma quadra e reduz o tempo ótimo para 150 minutos.

Na saída, `optimal` é nulo se a rota for inviável. O campo `nearest` contém a alternativa gulosa. Cada plano informa tempo total, trânsito, espera, janelas perdidas e a sequência de visitas com horário inicial, atraso e carga.

### Versão web

```sh
zig build-exe src/route.zig -target wasm32-freestanding -fno-entry -rdynamic -O ReleaseSmall "-femit-bin=web/route.wasm"
python -m http.server 8080 --bind 127.0.0.1 --directory web
```

Abra [localhost:8080](http://127.0.0.1:8080/). Qualquer servidor HTTP estático serve a pasta `web/`. A interface usa JavaScript para ler a memória do WebAssembly e desenhar o mapa em SVG. Os cálculos são locais. Ao atualizar a branch `main`, o [workflow](.github/workflows/ci.yml) executa os testes, compila o módulo e publica os arquivos no GitHub Pages.

## Verificação e limites

Os nove testes comparam a programação dinâmica com enumeração exaustiva em 36 instâncias menores e verificam rotas completas, precedência, capacidade, pontes, espera, prazos inclusivos, cenários inviáveis e validação da entrada.

A simulação considera um veículo e uma cidade fictícia. Não modela variações no trânsito, temperatura, consumo, tempo máximo de transporte ou regras de conservação. Os tempos exibidos demonstram o algoritmo e não estimam trajetos reais.

As fontes [Manrope](web/fonts/manrope-license.txt) e [IBM Plex Mono](web/fonts/plex-license.txt) acompanham suas licenças.
