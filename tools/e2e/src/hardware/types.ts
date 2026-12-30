export type HardwareDevice = {
  // Answers what the device asks and returns the text of each page it showed
  answer: (decision: "approve" | "reject") => Promise<string[]>;
  isWaiting: () => Promise<boolean>;
  stop: () => void;
};
