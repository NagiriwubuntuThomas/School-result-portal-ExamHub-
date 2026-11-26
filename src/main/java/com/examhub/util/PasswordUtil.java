package com.examhub.util;

import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

/**
 * PBKDF2 password hashing with a unique random salt for every password.
 *
 * Stored format:
 *   PBKDF2$iterations$saltHex$hashHex
 *
 * The password itself is never stored. verify() uses a constant-time
 * comparison to avoid timing leaks.
 */
public final class PasswordUtil {

    private static final String ALGORITHM = "PBKDF2WithHmacSHA256";
    private static final String PREFIX = "PBKDF2";
    private static final int ITERATIONS = 120000;
    private static final int KEY_LENGTH_BITS = 256;
    private static final int SALT_BYTES = 16;

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final char[] HEX = "0123456789abcdef".toCharArray();

    private PasswordUtil() {
        // Utility class.
    }

    /** Convenience method for String passwords. */
    public static String hash(String password) {
        if (password == null) {
            throw new IllegalArgumentException("Password must not be null.");
        }
        return hash(password.toCharArray());
    }

    /** Creates a new salted hash for the given password. */
    public static String hash(char[] password) {
        if (password == null) {
            throw new IllegalArgumentException("Password must not be null.");
        }

        byte[] salt = new byte[SALT_BYTES];
        RANDOM.nextBytes(salt);
        byte[] derived = derive(password, salt, ITERATIONS, KEY_LENGTH_BITS);

        return PREFIX + "$" + ITERATIONS + "$" + toHex(salt) + "$" + toHex(derived);
    }

    /** Convenience method for String passwords. */
    public static boolean verify(String password, String storedValue) {
        if (password == null) {
            return false;
        }
        return verify(password.toCharArray(), storedValue);
    }

    /** Verifies a password against a stored PBKDF2 value. */
    public static boolean verify(char[] password, String storedValue) {
        if (password == null || storedValue == null) {
            return false;
        }

        String[] parts = storedValue.split("\\$");
        if (parts.length != 4 || !PREFIX.equals(parts[0])) {
            return false;
        }

        try {
            int iterations = Integer.parseInt(parts[1]);
            byte[] salt = fromHex(parts[2]);
            byte[] expected = fromHex(parts[3]);
            byte[] actual = derive(password, salt, iterations, expected.length * 8);
            return MessageDigest.isEqual(expected, actual);
        } catch (IllegalArgumentException | IllegalStateException ex) {
            return false;
        }
    }

    private static byte[] derive(char[] password, byte[] salt, int iterations, int keyLengthBits) {
        PBEKeySpec spec = new PBEKeySpec(password, salt, iterations, keyLengthBits);
        try {
            SecretKeyFactory factory = SecretKeyFactory.getInstance(ALGORITHM);
            return factory.generateSecret(spec).getEncoded();
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("PBKDF2 algorithm is not available.", ex);
        } catch (java.security.spec.InvalidKeySpecException ex) {
            throw new IllegalStateException("Invalid password key specification.", ex);
        } finally {
            spec.clearPassword();
        }
    }

    private static String toHex(byte[] bytes) {
        StringBuilder result = new StringBuilder(bytes.length * 2);
        for (byte value : bytes) {
            int unsigned = value & 0xff;
            result.append(HEX[unsigned >>> 4]);
            result.append(HEX[unsigned & 0x0f]);
        }
        return result.toString();
    }

    private static byte[] fromHex(String hex) {
        if (hex == null || hex.length() % 2 != 0) {
            throw new IllegalArgumentException("Invalid hex value.");
        }

        byte[] result = new byte[hex.length() / 2];
        for (int i = 0; i < result.length; i++) {
            int high = Character.digit(hex.charAt(i * 2), 16);
            int low = Character.digit(hex.charAt(i * 2 + 1), 16);
            if (high < 0 || low < 0) {
                throw new IllegalArgumentException("Invalid hex value.");
            }
            result[i] = (byte) ((high << 4) | low);
        }
        return result;
    }
}
