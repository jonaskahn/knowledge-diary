/**
 * The eight interactive explainers.
 *
 * Content rule: every step is a fact that already exists in the book, or a
 * mechanism that is standard and uncontroversial. Numbers are kept out on purpose;
 * the numbers sheet is where cited figures live.
 */
import type { ExplainerSpec } from './explainer-types';

export type { ExplainerSpec };

export const EXPLAINERS: ExplainerSpec[] = [
  {
    id: 'nosql.ring',
    title: 'Consistent hashing: why adding a node only moves 1/N of the keys',
    layout: 'ring',
    nodes: [
      { id: 'n1', label: 'node A' },
      { id: 'n2', label: 'node B' },
      { id: 'n3', label: 'node C' },
      { id: 'n4', label: 'node D' },
      { id: 'key', label: 'key' },
    ],
    steps: [
      {
        title: 'Hash the key and the nodes onto the same ring',
        body: 'Both keys and nodes are hashed onto a circle. A key belongs to the first node clockwise from it. No central directory, no coordinator: any node can answer the same question.',
        active: ['key'],
        edges: [
          ['n1', 'n2'],
          ['n2', 'n3'],
          ['n3', 'n4'],
          ['n4', 'n1'],
        ],
      },
      {
        title: 'A key belongs to the next node clockwise',
        body: 'This is the whole lookup rule. Because the ring is a circle, the walk is short and the owner is deterministic.',
        active: ['key', 'n3'],
        edges: [
          ['key', 'n3'],
          ['n1', 'n2'],
          ['n2', 'n3'],
          ['n3', 'n4'],
          ['n4', 'n1'],
        ],
      },
      {
        title: 'Remove a node: only its own range moves',
        body: 'When node C leaves, only the keys between B and C move. Every other key stays where it is. With node = hash(key) % N, almost every key would move instead.',
        active: ['n2', 'n4'],
        edges: [
          ['n1', 'n2'],
          ['n2', 'n4'],
          ['n4', 'n1'],
        ],
      },
      {
        title: 'Why virtual nodes exist',
        body: 'A few real nodes leave uneven gaps, so one node owns most of the ring. Giving each node many virtual positions evens the load out. That is the same idea as a shard bucket count: pick it high, change it rarely.',
        active: ['n1', 'n2', 'n3', 'n4'],
        edges: [
          ['n1', 'n2'],
          ['n2', 'n3'],
          ['n3', 'n4'],
          ['n4', 'n1'],
        ],
      },
    ],
  },
  {
    id: 'vector.hnsw',
    title: 'HNSW: how a vector index trades recall for latency',
    layout: 'grid',
    nodes: [
      { id: 'q', label: 'query' },
      { id: 'entry', label: 'entry point' },
      { id: 'l2', label: 'upper layer' },
      { id: 'l1', label: 'middle layer' },
      { id: 'l0', label: 'base layer' },
      { id: 'cand', label: 'candidate' },
    ],
    steps: [
      {
        title: 'Start at the top layer, at the entry point',
        body: 'The upper layers are sparse. They are a highway: few points, long hops. You are looking for the neighbourhood of the query, not the answer yet.',
        active: ['q', 'entry'],
        edges: [['q', 'entry']],
      },
      {
        title: 'Greedily descend while a neighbour is closer',
        body: 'At each layer you move to the nearest neighbour you can see and drop down when you cannot improve. Each drop adds detail and cost.',
        active: ['entry', 'l2', 'l1'],
        edges: [
          ['entry', 'l2'],
          ['l2', 'l1'],
        ],
      },
      {
        title: 'At the base layer, widen the search with ef',
        body: 'ef is the size of the candidate list kept during the walk. Bigger ef costs latency and buys recall. It is a per-query knob, so you can tune it without rebuilding the index.',
        active: ['l0', 'cand', 'q'],
        edges: [
          ['l1', 'l0'],
          ['q', 'cand'],
        ],
      },
      {
        title: 'm and ef_construct are paid at build time',
        body: 'm is how many links each point keeps, ef_construct is how hard the builder searches. They are fixed when the graph is built, which is why an embedding model change means a new collection.',
        active: ['l0', 'l1', 'l2'],
        edges: [
          ['l2', 'l1'],
          ['l1', 'l0'],
        ],
      },
      {
        title: 'Filtering inside the walk, not after it',
        body: 'A tenant filter applied after the search can leave you with almost nothing. Filter during traversal, and index the filter field so the walk can skip whole regions.',
        active: ['q', 'l0', 'cand'],
        edges: [
          ['q', 'l0'],
          ['l0', 'cand'],
        ],
      },
    ],
  },
  {
    id: 'rag.hybrid',
    title: 'Hybrid search: two ranked lists, one result set',
    layout: 'column',
    nodes: [
      { id: 'q', label: 'question' },
      { id: 'dense', label: 'dense list' },
      { id: 'sparse', label: 'BM25 list' },
      { id: 'rrf', label: 'fusion (RRF)' },
      { id: 'rerank', label: 'reranker' },
      { id: 'answer', label: 'answer' },
    ],
    steps: [
      {
        title: 'Run both retrievers on the same question',
        body: 'Vector search finds meaning: "cheap laptop" matches "budget notebook". BM25 finds exact terms: a model number, an error code. They fail in different places, which is why both run.',
        active: ['q', 'dense', 'sparse'],
        edges: [
          ['q', 'dense'],
          ['q', 'sparse'],
        ],
      },
      {
        title: 'Fuse the lists without comparing raw scores',
        body: 'Cosine similarity and BM25 scores are not on the same scale. Reciprocal Rank Fusion only uses rank position, so the two lists can be merged without calibration.',
        active: ['dense', 'sparse', 'rrf'],
        edges: [
          ['dense', 'rrf'],
          ['sparse', 'rrf'],
        ],
      },
      {
        title: 'Rerank the shortlist with a cross-encoder',
        body: 'The first pass is a bi-encoder: question and chunk are embedded separately, which is fast and rough. A cross-encoder reads them together, which is accurate and slow, so it only sees the shortlist.',
        active: ['rrf', 'rerank'],
        edges: [['rrf', 'rerank']],
      },
      {
        title: 'Generate with citations, then measure',
        body: 'The answer points at the chunks it used. Retrieval metrics (recall@k, MRR) and generation metrics (faithfulness) are measured separately so you know which half broke.',
        active: ['rerank', 'answer'],
        edges: [['rerank', 'answer']],
      },
    ],
  },
  {
    id: 'evdeep.outbox',
    title: 'Outbox and inbox: turning at-least-once into once-in-effect',
    layout: 'row',
    nodes: [
      { id: 'svc', label: 'service' },
      { id: 'db', label: 'same transaction' },
      { id: 'outbox', label: 'outbox row' },
      { id: 'relay', label: 'relay' },
      { id: 'topic', label: 'topic' },
      { id: 'inbox', label: 'consumer inbox' },
    ],
    steps: [
      {
        title: 'The dual write is the problem',
        body: 'Saving to the database and publishing an event are two systems. One can succeed while the other fails, and then the world is inconsistent forever.',
        active: ['svc', 'db'],
        edges: [['svc', 'db']],
      },
      {
        title: 'Write the event in the same transaction',
        body: 'The state change and the outbox row commit together. Either both are visible or neither is.',
        active: ['svc', 'db', 'outbox'],
        edges: [
          ['svc', 'db'],
          ['db', 'outbox'],
        ],
      },
      {
        title: 'A relay publishes, then marks the row done',
        body: 'The relay can crash at any point: that only means it publishes again. Publishing twice is acceptable because the consumer is idempotent.',
        active: ['outbox', 'relay', 'topic'],
        edges: [
          ['outbox', 'relay'],
          ['relay', 'topic'],
        ],
      },
      {
        title: 'The consumer records the event id it handled',
        body: 'The inbox table and the business write share one transaction. A duplicate delivery finds the id already there and does nothing.',
        active: ['topic', 'inbox'],
        edges: [['topic', 'inbox']],
      },
      {
        title: 'Now the effect happens once',
        body: 'Exactly-once delivery does not exist across systems. Once-in-effect does, and it is built from at-least-once delivery plus an idempotent handler.',
        active: ['svc', 'db', 'outbox', 'relay', 'topic', 'inbox'],
        edges: [
          ['svc', 'db'],
          ['db', 'outbox'],
          ['outbox', 'relay'],
          ['relay', 'topic'],
          ['topic', 'inbox'],
        ],
      },
    ],
  },
  {
    id: 'microdeep.saga',
    title: 'Saga: local transactions and compensations',
    layout: 'row',
    nodes: [
      { id: 'order', label: 'order' },
      { id: 'stock', label: 'reserve stock' },
      { id: 'pay', label: 'take payment' },
      { id: 'ship', label: 'shipment' },
      { id: 'fail', label: 'failure' },
      { id: 'comp', label: 'compensate' },
    ],
    steps: [
      {
        title: 'Each step commits locally',
        body: 'A saga is a sequence of local transactions. Nothing is held open across the network, which is the whole point compared with two-phase commit.',
        active: ['order', 'stock'],
        edges: [['order', 'stock']],
      },
      {
        title: 'The next step cannot do its job',
        body: 'Payment fails, or the warehouse refuses the shipment. The saga cannot roll back: the earlier steps are already committed and possibly observed.',
        active: ['pay', 'fail'],
        edges: [
          ['stock', 'pay'],
          ['pay', 'fail'],
        ],
      },
      {
        title: 'Run compensations in reverse order',
        body: 'A compensating action is a new local transaction that semantically undoes an earlier one. It is not a rollback, and it can fail too, so it needs its own retries.',
        active: ['fail', 'comp', 'stock'],
        edges: [
          ['fail', 'comp'],
          ['comp', 'stock'],
        ],
      },
      {
        title: 'Orchestrate when the flow is long',
        body: 'A central orchestrator (Temporal, Camunda, a saga table) records where the flow is, applies timeouts and makes the state inspectable. Choreography stays for simple reactions.',
        active: ['order', 'stock', 'pay', 'ship'],
        edges: [
          ['order', 'stock'],
          ['stock', 'pay'],
          ['pay', 'ship'],
        ],
      },
    ],
  },
  {
    id: 'node.eventloop',
    title: 'The Node event loop: what runs before the next phase',
    layout: 'ring',
    nodes: [
      { id: 'tick', label: 'process.nextTick' },
      { id: 'promise', label: 'promise callbacks' },
      { id: 'timers', label: 'timers' },
      { id: 'poll', label: 'poll (I/O)' },
      { id: 'check', label: 'setImmediate' },
      { id: 'close', label: 'close callbacks' },
    ],
    steps: [
      {
        title: 'The tick and promise queues drain first',
        body: 'After the current operation, nextTick callbacks run, then promise callbacks. A chain that never ends here starves I/O completely.',
        active: ['tick', 'promise'],
        edges: [['tick', 'promise']],
      },
      {
        title: 'Then the loop enters its phases',
        body: 'Timers, then pending callbacks, then poll (where I/O callbacks arrive), then setImmediate, then close callbacks.',
        active: ['timers', 'poll', 'check', 'close'],
        edges: [
          ['promise', 'timers'],
          ['timers', 'poll'],
          ['poll', 'check'],
          ['check', 'close'],
        ],
      },
      {
        title: 'Blocking work stops every phase',
        body: 'JavaScript runs on one thread. A long synchronous function freezes the loop, so every queued request waits. Move CPU work to worker threads or another process.',
        active: ['poll'],
        edges: [['close', 'poll']],
      },
      {
        title: 'Scaling out beats scaling in',
        body: 'On Kubernetes, one process per container and more pods usually beats the cluster module inside a pod, because the orchestrator already does restarts, health checks and placement.',
        active: ['timers', 'poll', 'check'],
        edges: [
          ['poll', 'check'],
          ['check', 'timers'],
        ],
      },
    ],
  },
  {
    id: 'springdeep.proxy',
    title: 'Why @Transactional silently does nothing on a self-call',
    layout: 'row',
    nodes: [
      { id: 'caller', label: 'controller' },
      { id: 'proxy', label: 'proxy' },
      { id: 'outer', label: 'outer method' },
      { id: 'inner', label: 'inner method' },
      { id: 'tx', label: 'transaction' },
    ],
    steps: [
      {
        title: 'The bean you inject is a proxy',
        body: 'Spring wraps the bean so it can start a transaction, check security and so on. Only calls that pass through the proxy get that behaviour.',
        active: ['caller', 'proxy'],
        edges: [['caller', 'proxy']],
      },
      {
        title: 'A call from outside crosses the proxy',
        body: 'The controller calls the proxy, the proxy opens a transaction and delegates to the real object. This is the working path.',
        active: ['proxy', 'outer', 'tx'],
        edges: [
          ['proxy', 'outer'],
          ['outer', 'tx'],
        ],
      },
      {
        title: 'The self-call does not cross it',
        body: 'Inside the real object, this.inner() is a plain Java call. No proxy, so @Transactional with REQUIRES_NEW never takes effect. Nothing warns you at runtime.',
        active: ['outer', 'inner'],
        edges: [['outer', 'inner']],
      },
      {
        title: 'The fixes',
        body: 'Move the inner method to another bean, inject the proxy and call through it, or use TransactionTemplate. Also: private methods, swallowed exceptions and checked exceptions without rollbackFor all defeat it.',
        active: ['caller', 'proxy', 'outer', 'inner', 'tx'],
        edges: [
          ['caller', 'proxy'],
          ['proxy', 'outer'],
          ['proxy', 'inner'],
          ['outer', 'tx'],
        ],
      },
    ],
  },
  {
    id: 'sqldeep.lsm',
    title: 'B-tree vs LSM: where the write goes',
    layout: 'column',
    nodes: [
      { id: 'write', label: 'write' },
      { id: 'wal', label: 'log (WAL)' },
      { id: 'mem', label: 'memtable' },
      { id: 'sst', label: 'sorted files' },
      { id: 'compact', label: 'compaction' },
      { id: 'read', label: 'read' },
    ],
    steps: [
      {
        title: 'A write is an append',
        body: 'The write goes to a log for durability and to an in-memory table for speed. Nothing is updated in place, so writes are sequential and cheap.',
        active: ['write', 'wal', 'mem'],
        edges: [
          ['write', 'wal'],
          ['write', 'mem'],
        ],
      },
      {
        title: 'The memtable is flushed as an immutable file',
        body: 'When it fills, it is written out as a sorted, immutable file. Segments are never modified, which is why deletes are tombstones rather than removals.',
        active: ['mem', 'sst'],
        edges: [['mem', 'sst']],
      },
      {
        title: 'Compaction pays the bill later',
        body: 'Background compaction merges files to keep reads fast and reclaim space. It trades write amplification and disk I/O for the speed of the original write.',
        active: ['sst', 'compact'],
        edges: [
          ['sst', 'compact'],
          ['compact', 'sst'],
        ],
      },
      {
        title: 'A read may check several places',
        body: 'A read looks in the memtable and then in several files, newest to oldest. Bloom filters and sparse indexes keep that from being a full scan every time.',
        active: ['read', 'mem', 'sst'],
        edges: [
          ['read', 'mem'],
          ['read', 'sst'],
        ],
      },
      {
        title: 'The B-tree does the opposite',
        body: 'A B-tree updates pages in place. Reads are predictable and few, but a write touches several pages and can split them. Same trade-off, opposite direction.',
        active: ['write', 'read'],
        edges: [
          ['write', 'read'],
          ['read', 'sst'],
        ],
      },
    ],
  },
];
