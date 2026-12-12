package com.lagiism.email.service;

public interface AesGcmCryptoService {
    String encrypt(String plaintext);
    String decrypt(String encoded);
}