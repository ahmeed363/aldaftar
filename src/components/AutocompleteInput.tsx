'use client';

import { useState, useEffect, useRef, KeyboardEvent } from 'react';
import { getSuggestions } from '@/lib/suggestions';

interface AutocompleteInputProps {
    id: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    className?: string;
    style?: React.CSSProperties;
    wordFrequency: Map<string, number>;
    phraseFrequency?: Map<string, number>;
    maxSuggestions?: number;
    rows?: number;
}

export default function AutocompleteInput({
    id,
    value,
    onChange,
    placeholder = '',
    className = '',
    style = {},
    wordFrequency,
    phraseFrequency,
    maxSuggestions = 5,
    rows = 3
}: AutocompleteInputProps) {
    const [suggestions, setSuggestions] = useState<string[]>([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [selectedIndex, setSelectedIndex] = useState(-1);
    const [cursorPosition, setCursorPosition] = useState(0);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const suggestionsRef = useRef<HTMLDivElement>(null);

    // Get the current word being typed
    const getCurrentWord = (text: string, position: number): { word: string; start: number; end: number } => {
        const beforeCursor = text.substring(0, position);
        const afterCursor = text.substring(position);

        const startMatch = beforeCursor.match(/\S+$/);
        const endMatch = afterCursor.match(/^\S+/);

        const start = startMatch ? position - startMatch[0].length : position;
        const end = endMatch ? position + endMatch[0].length : position;
        const word = text.substring(start, end);

        return { word, start, end };
    };

    // Update suggestions when value or cursor position changes
    useEffect(() => {
        const currentWord = getCurrentWord(value, cursorPosition);

        if (currentWord.word.trim().length > 0) {
            // Get word suggestions
            const wordSugs = getSuggestions(currentWord.word, wordFrequency, maxSuggestions);

            // Get phrase suggestions if available
            let phraseSugs: string[] = [];
            if (phraseFrequency && value.trim().length > 0) {
                const phraseList = Array.from(phraseFrequency.entries())
                    .filter(([phrase]) => phrase.toLowerCase().startsWith(value.toLowerCase()))
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 3)
                    .map(([phrase]) => phrase);
                phraseSugs = phraseList;
            }

            // Combine suggestions (phrases first, then words)
            const allSuggestions = [...new Set([...phraseSugs, ...wordSugs])].slice(0, maxSuggestions);

            setSuggestions(allSuggestions);
            setShowSuggestions(allSuggestions.length > 0);
            setSelectedIndex(-1);
        } else {
            // Show most common phrases when starting fresh
            if (phraseFrequency && value.trim().length === 0) {
                const commonPhrases = Array.from(phraseFrequency.entries())
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, maxSuggestions)
                    .map(([phrase]) => phrase);

                setSuggestions(commonPhrases);
                setShowSuggestions(false); // Don't show automatically
            } else {
                setSuggestions([]);
                setShowSuggestions(false);
            }
        }
    }, [value, cursorPosition, wordFrequency, phraseFrequency, maxSuggestions]);

    // Handle keyboard navigation
    const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
        if (!showSuggestions || suggestions.length === 0) return;

        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                setSelectedIndex(prev => (prev + 1) % suggestions.length);
                break;
            case 'ArrowUp':
                e.preventDefault();
                setSelectedIndex(prev => (prev - 1 + suggestions.length) % suggestions.length);
                break;
            case 'Enter':
                if (selectedIndex >= 0) {
                    e.preventDefault();
                    selectSuggestion(suggestions[selectedIndex]);
                }
                break;
            case 'Escape':
                e.preventDefault();
                setShowSuggestions(false);
                setSelectedIndex(-1);
                break;
        }
    };

    // Select a suggestion
    const selectSuggestion = (suggestion: string) => {
        const currentWord = getCurrentWord(value, cursorPosition);

        // Always replace just the current word, keeping the rest of the text
        const newValue =
            value.substring(0, currentWord.start) +
            suggestion +
            ' ' + // Add space after the suggestion
            value.substring(currentWord.end);

        onChange(newValue.trim()); // Trim to avoid extra spaces at start/end
        setShowSuggestions(false);
        setSelectedIndex(-1);

        // Set cursor after the inserted word (including the space)
        setTimeout(() => {
            if (textareaRef.current) {
                const newPosition = currentWord.start + suggestion.length + 1; // +1 for the space
                textareaRef.current.setSelectionRange(newPosition, newPosition);
                textareaRef.current.focus();
            }
        }, 0);
    };
    // Update cursor position on selection change
    const handleSelectionChange = () => {
        if (textareaRef.current) {
            setCursorPosition(textareaRef.current.selectionStart);
        }
    };

    return (
        <div style={{ position: 'relative', width: '100%' }}>
            <textarea
                ref={textareaRef}
                id={id}
                className={className}
                style={style}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                onKeyDown={handleKeyDown}
                onSelect={handleSelectionChange}
                onClick={handleSelectionChange}
                placeholder={placeholder}
                rows={rows}
            />

            {showSuggestions && suggestions.length > 0 && (
                <div
                    ref={suggestionsRef}
                    style={{
                        position: 'absolute',
                        top: '100%',
                        left: 0,
                        right: 0,
                        marginTop: '0.5rem',
                        background: 'white',
                        border: '2px solid var(--color-border)',
                        borderRadius: 'var(--radius-md)',
                        boxShadow: 'var(--shadow-lg)',
                        maxHeight: '200px',
                        overflowY: 'auto',
                        zIndex: 1000
                    }}
                >
                    {suggestions.map((suggestion, index) => (
                        <div
                            key={index}
                            onClick={() => selectSuggestion(suggestion)}
                            style={{
                                padding: '0.75rem 1rem',
                                cursor: 'pointer',
                                background: index === selectedIndex ? 'var(--color-primary)' : 'white',
                                color: index === selectedIndex ? 'white' : 'var(--color-text-primary)',
                                transition: 'all var(--transition-fast)',
                                borderBottom: index < suggestions.length - 1 ? '1px solid var(--color-border)' : 'none',
                                fontWeight: index === selectedIndex ? '700' : '500',
                                fontSize: '0.95rem'
                            }}
                            onMouseEnter={() => setSelectedIndex(index)}
                        >
                            {suggestion}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
