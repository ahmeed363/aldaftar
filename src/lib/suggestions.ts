import { db, Transaction } from '@/lib/db';

/**
 * Extract all unique words from transaction notes
 * @param transactions Array of transactions
 * @returns Array of unique words sorted by frequency
 */
export const extractWords = (transactions: Transaction[]): Map<string, number> => {
    const wordFrequency = new Map<string, number>();

    transactions.forEach(transaction => {
        if (!transaction.note) return;

        // Split by spaces and filter out empty strings
        const words = transaction.note
            .split(/\s+/)
            .map(word => word.trim())
            .filter(word => word.length > 0);

        words.forEach(word => {
            const count = wordFrequency.get(word) || 0;
            wordFrequency.set(word, count + 1);
        });
    });

    return wordFrequency;
};

/**
 * Get word suggestions based on current input
 * @param input Current user input
 * @param wordFrequency Map of words with their frequencies
 * @param maxSuggestions Maximum number of suggestions to return
 * @returns Array of suggested words sorted by relevance
 */
export const getSuggestions = (
    input: string,
    wordFrequency: Map<string, number>,
    maxSuggestions: number = 5
): string[] => {
    if (!input || input.trim().length === 0) {
        // Return most frequent words when no input
        return Array.from(wordFrequency.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, maxSuggestions)
            .map(([word]) => word);
    }

    const inputLower = input.toLowerCase().trim();
    const words = Array.from(wordFrequency.entries());

    // Filter words that start with or contain the input
    const startsWith = words
        .filter(([word]) => word.toLowerCase().startsWith(inputLower))
        .sort((a, b) => b[1] - a[1]); // Sort by frequency

    const contains = words
        .filter(([word]) =>
            !word.toLowerCase().startsWith(inputLower) &&
            word.toLowerCase().includes(inputLower)
        )
        .sort((a, b) => b[1] - a[1]); // Sort by frequency

    // Combine: prioritize words that start with input
    const suggestions = [...startsWith, ...contains]
        .slice(0, maxSuggestions)
        .map(([word]) => word);

    return suggestions;
};

/**
 * Get common phrases from transaction notes
 * @param transactions Array of transactions
 * @param minLength Minimum phrase length
 * @returns Array of common phrases sorted by frequency
 */
export const getCommonPhrases = (
    transactions: Transaction[],
    minLength: number = 2
): Map<string, number> => {
    const phraseFrequency = new Map<string, number>();

    transactions.forEach(transaction => {
        if (!transaction.note) return;

        const note = transaction.note.trim();
        if (note.length >= minLength) {
            const count = phraseFrequency.get(note) || 0;
            phraseFrequency.set(note, count + 1);
        }
    });

    return phraseFrequency;
};

/**
 * Load suggestions for a specific user
 * @param userId User ID
 * @returns Object with word and phrase suggestions
 */
export const loadUserSuggestions = async (userId: number) => {
    try {
        // Get all transactions for this user
        const transactions = await db.transactions
            .where('userId')
            .equals(userId)
            .toArray();

        const wordFrequency = extractWords(transactions);
        const phraseFrequency = getCommonPhrases(transactions);

        return {
            words: wordFrequency,
            phrases: phraseFrequency,
            totalTransactions: transactions.length
        };
    } catch (error) {
        console.error('Error loading suggestions:', error);
        return {
            words: new Map<string, number>(),
            phrases: new Map<string, number>(),
            totalTransactions: 0
        };
    }
};
