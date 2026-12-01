# Tablewise — Restaurant POS

Independent restaurant management application. The public Pritam Fast Food website and offline Android app are separate projects.

The application remains in `pos/` to preserve the existing Railway root directory and CI paths. See [pos/README.md](pos/README.md) for configuration, local development and deployment. Keep production environment variables and PostgreSQL intact. Some deployment-specific extension values may still be required; see the application README.

Run tests from `pos/` with `bun test`. Do not commit production credentials or data.
