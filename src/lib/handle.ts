const ADJECTIVES = [
  "Swingy", "Smooth", "Groovy", "Jazzy", "Bouncy", "Breezy", "Snappy", "Mellow",
  "Sparkly", "Funky", "Dapper", "Zesty", "Cheeky", "Velvet", "Sunny", "Nimble",
  "Lively", "Plucky", "Rhythmic", "Spinning", "Gliding", "Dancing", "Happy", "Cosmic",
];

const ANIMALS = [
  "Otter", "Fox", "Heron", "Panda", "Gecko", "Falcon", "Badger", "Koala",
  "Lynx", "Robin", "Newt", "Moose", "Finch", "Llama", "Wombat", "Ibis",
  "Marmot", "Quokka", "Sparrow", "Tapir", "Walrus", "Yak", "Zebra", "Puffin",
];

/** Fun, memorable handle like "SwingyOtter42". `rand` is injectable for tests. */
export function generateHandle(rand: () => number = Math.random): string {
  const pick = <T,>(list: T[]) => list[Math.floor(rand() * list.length)];
  const number = 10 + Math.floor(rand() * 90);
  return `${pick(ADJECTIVES)}${pick(ANIMALS)}${number}`;
}
