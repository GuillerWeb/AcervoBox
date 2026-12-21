// As funções de /api importam com final .js, como a Vercel espera. Aqui o Node roda
// os arquivos .ts direto, então o final é trocado quando o .js não existe.
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (!/^\.{1,2}\/.*\.js$/.test(specifier)) throw error;
      return next(specifier.replace(/\.js$/, '.ts'), context);
    }
  },
});
