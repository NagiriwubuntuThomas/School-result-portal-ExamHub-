package com.examhub.util;

/** Small manual JSON array writer used with JsonWriter. */
public final class JsonArray {

    private final StringBuilder out = new StringBuilder("[");
    private boolean firstItem = true;

    /** Adds a completed JSON object. */
    public JsonArray add(JsonWriter item) {
        return addRaw(item == null ? "null" : item.build());
    }

    /** Adds an already-built JSON value. */
    public JsonArray addRaw(String jsonValue) {
        if (!firstItem) {
            out.append(',');
        }
        firstItem = false;
        out.append(jsonValue == null ? "null" : jsonValue);
        return this;
    }

    /** Returns the completed JSON array. This method may be called more than once. */
    public String build() {
        return out.toString() + "]";
    }
}
