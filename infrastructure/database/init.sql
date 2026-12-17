-- PostgreSQL initialization script for Enterprise AI Knowledge Platform
-- Executed automatically on first container startup via /docker-entrypoint-initdb.d

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
