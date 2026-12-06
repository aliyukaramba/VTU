module.exports = {
  preset: "jest-expo",
  setupFilesAfterEnv: [],
  moduleNameMapper: { "^@/(.*)$": "<rootDir>/src/$1" },
  testPathIgnorePatterns: ["/node_modules/"],
};
