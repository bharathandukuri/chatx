export const getEnv = (key: string, defaultValue?: string): string => {
    const value = process.env[key];
    if (value) return value;
    if (defaultValue) return defaultValue;
    throw new Error(`Missing environment variable: ${key}`);
};
