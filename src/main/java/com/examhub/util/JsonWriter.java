package com.examhub.util;

/**
 * Small manual JSON object writer.
 *
 * This avoids adding a third-party JSON library. Values are escaped before
 * they are placed in the response.
 */
public final class JsonWriter {

    private static final char[] HEX = "0123456789abcdef".toCharArray();

    private final StringBuilder out = new StringBuilder("{");
    private boolean firstField = true;

    /** Adds a string field. A null value is written as JSON null. */
    public JsonWriter string(String name, String value) {
        beginField(name);
        writeString(value);
        return this;
    }

    /** Adds a numeric field. A null value is written as JSON null. */
    public JsonWriter number(String name, Number value) {
        beginField(name);
        if (value == null) {
            out.append("null");
        } else {
            out.append(value.toString());
        }
        return this;
    }

    /** Adds a boolean field. */
    public JsonWriter bool(String name, boolean value) {
        beginField(name);
        out.append(value ? "true" : "false");
        return this;
    }

    /** Adds an already-built JSON value, such as an array or nested object. */
    public JsonWriter raw(String name, String jsonValue) {
        beginField(name);
        out.append(jsonValue == null ? "null" : jsonValue);
        return this;
    }

    /** Returns the completed JSON object. This method may be called more than once. */
    public String build() {
        return out.toString() + "}";
    }

    private void beginField(String name) {
        if (!firstField) {
            out.append(',');
        }
        firstField = false;
        writeString(name);
        out.append(':');
    }

    private void writeString(String value) {
        if (value == null) {
            out.append("null");
            return;
        }

        out.append('"');
        for (int i = 0; i < value.length(); i++) {
            char ch = value.charAt(i);
            switch (ch) {
                case '"':
                    out.append("\\\"");
                    break;
                case '\\':
                    out.append("\\\\");
                    break;
                case '\b':
                    out.append("\\b");
                    break;
                case '\f':
                    out.append("\\f");
                    break;
                case '\n':
                    out.append("\\n");
                    break;
                case '\r':
                    out.append("\\r");
                    break;
                case '\t':
                    out.append("\\t");
                    break;
                default:
                    if (ch < 0x20) {
                        out.append("\\u00");
                        out.append(HEX[(ch >> 4) & 0x0F]);
                        out.append(HEX[ch & 0x0F]);
                    } else {
                        out.append(ch);
                    }
                    break;
            }
        }
        out.append('"');
    }
}
