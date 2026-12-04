import { memoryStore } from '../repositories/memory-store';

async function main() {
  memoryStore.ensureSeeded();
  console.log(
    `Seeded ${memoryStore.documents.length} documents, ${memoryStore.nodes.length} nodes, ${memoryStore.edges.length} edges.`
  );
}

void main();
