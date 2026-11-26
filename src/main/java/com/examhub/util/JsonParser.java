package com.examhub.util;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Small JSON reader for servlet request bodies.
 *
 * The project does not use a JSON library. This parser supports the JSON
 * needed by ExamHub: objects, arrays, strings, numbers and literals.
 */
public final class JsonParser {

    private static final int MAX_DEPTH = 32;

    private JsonParser() {
        // Utility class.
    }

    /** Parses one complete JSON value. */
    public static Object parse(String text) {
        if (text == null) {
            throw new IllegalArgumentException("JSON body is missing.");
        }
        return new Parser(text).parseDocument();
    }

    private static final class Parser {

        private final String text;
        private int position;
        private int depth;

        private Parser(String text) {
            this.text = text;
        }

        private Object parseDocument() {
            skipWhitespace();
            Object value = parseValue();
            skipWhitespace();
            if (position != text.length()) {
                fail("unexpected content after the JSON value");
            }
            return value;
        }

        private Object parseValue() {
            if (position >= text.length()) {
                fail("expected a value");
            }

            char ch = text.charAt(position);
            switch (ch) {
                case '{':
                    return parseObject();
                case '[':
                    return parseArray();
                case '"':
                    return parseString();
                case 't':
                    return parseLiteral("true", Boolean.TRUE);
                case 'f':
                    return parseLiteral("false", Boolean.FALSE);
                case 'n':
                    return parseLiteral("null", null);
                default:
                    if (ch == '-' || isDigit(ch)) {
                        return parseNumber();
                    }
                    fail("unexpected character");
                    return null;
            }
        }

        private Map<String, Object> parseObject() {
            enterDepth();
            expect('{');
            Map<String, Object> object = new LinkedHashMap<String, Object>();
            skipWhitespace();

            if (consumeIf('}')) {
                depth--;
                return object;
            }

            while (true) {
                skipWhitespace();
                if (position >= text.length() || text.charAt(position) != '"') {
                    fail("expected a quoted object key");
                }
                String key = parseString();
                if (object.containsKey(key)) {
                    fail("duplicate key: " + key);
                }

                skipWhitespace();
                expect(':');
                skipWhitespace();
                object.put(key, parseValue());

                skipWhitespace();
                if (consumeIf('}')) {
                    depth--;
                    return object;
                }
                if (!consumeIf(',')) {
                    fail("expected ',' or '}'");
                }
            }
        }

        private java.util.List<Object> parseArray() {
            enterDepth();
            expect('[');
            java.util.List<Object> array = new java.util.ArrayList<Object>();
            skipWhitespace();

            if (consumeIf(']')) {
                depth--;
                return array;
            }

            while (true) {
                skipWhitespace();
                array.add(parseValue());
                skipWhitespace();

                if (consumeIf(']')) {
                    depth--;
                    return array;
                }
                if (!consumeIf(',')) {
                    fail("expected ',' or ']'");
                }
            }
        }

        private String parseString() {
            expect('"');
            StringBuilder value = new StringBuilder();

            while (position < text.length()) {
                char ch = text.charAt(position++);
                if (ch == '"') {
                    return value.toString();
                }
                if (ch == '\\') {
                    if (position >= text.length()) {
                        fail("unterminated escape sequence");
                    }
                    char escaped = text.charAt(position++);
                    switch (escaped) {
                        case '"':
                            value.append('"');
                            break;
                        case '\\':
                            value.append('\\');
                            break;
                        case '/':
                            value.append('/');
                            break;
                        case 'b':
                            value.append('\b');
                            break;
                        case 'f':
                            value.append('\f');
                            break;
                        case 'n':
                            value.append('\n');
                            break;
                        case 'r':
                            value.append('\r');
                            break;
                        case 't':
                            value.append('\t');
                            break;
                        case 'u':
                            value.append(parseUnicodeEscape());
                            break;
                        default:
                            fail("invalid escape sequence");
                            break;
                    }
                } else if (ch < 0x20) {
                    fail("unescaped control character");
                } else {
                    value.append(ch);
                }
            }

            fail("unterminated string");
            return null;
        }

        private char parseUnicodeEscape() {
            if (position + 4 > text.length()) {
                fail("incomplete unicode escape");
            }
            int value = 0;
            for (int i = 0; i < 4; i++) {
                int digit = Character.digit(text.charAt(position++), 16);
                if (digit < 0) {
                    fail("invalid unicode escape");
                }
                value = (value << 4) + digit;
            }
            return (char) value;
        }

        private BigDecimal parseNumber() {
            int start = position;

            consumeIf('-');
            if (position >= text.length()) {
                fail("incomplete number");
            }

            char first = text.charAt(position);
            if (first == '0') {
                position++;
            } else if (first >= '1' && first <= '9') {
                consumeDigits();
            } else {
                fail("invalid number");
            }

            if (consumeIf('.')) {
                if (consumeDigits() == 0) {
                    fail("number has no digits after the decimal point");
                }
            }

            if (position < text.length()) {
                char exponent = text.charAt(position);
                if (exponent == 'e' || exponent == 'E') {
                    position++;
                    consumeIf('+');
                    consumeIf('-');
                    if (consumeDigits() == 0) {
                        fail("number has no exponent digits");
                    }
                }
            }

            try {
                return new BigDecimal(text.substring(start, position));
            } catch (NumberFormatException ex) {
                fail("invalid number");
                return null;
            }
        }

        private Object parseLiteral(String literal, Object value) {
            if (!text.startsWith(literal, position)) {
                fail("invalid literal");
            }
            position += literal.length();
            return value;
        }

        private int consumeDigits() {
            int start = position;
            while (position < text.length() && isDigit(text.charAt(position))) {
                position++;
            }
            return position - start;
        }

        private void enterDepth() {
            depth++;
            if (depth > MAX_DEPTH) {
                fail("JSON is nested too deeply");
            }
        }

        private void skipWhitespace() {
            while (position < text.length()) {
                char ch = text.charAt(position);
                if (ch == ' ' || ch == '\t' || ch == '\n' || ch == '\r') {
                    position++;
                } else {
                    break;
                }
            }
        }

        private boolean consumeIf(char expected) {
            if (position < text.length() && text.charAt(position) == expected) {
                position++;
                return true;
            }
            return false;
        }

        private void expect(char expected) {
            if (!consumeIf(expected)) {
                fail("expected '" + expected + "'");
            }
        }

        private boolean isDigit(char ch) {
            return ch >= '0' && ch <= '9';
        }

        private void fail(String message) {
            throw new IllegalArgumentException("Invalid JSON at position " + position + ": " + message);
        }
    }
}
