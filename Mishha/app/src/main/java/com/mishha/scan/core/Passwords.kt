package com.mishha.scan.core

/** Passwords typed for encrypted documents, kept in memory for this app session only. */
object Passwords { val map = java.util.concurrent.ConcurrentHashMap<Long, String>() }
