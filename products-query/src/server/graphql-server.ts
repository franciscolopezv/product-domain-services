import { ApolloServer } from '@apollo/server';
import { startStandaloneServer } from '@apollo/server/standalone';
import { schema } from '../graphql/schema';
import { QueryHandler } from '../query/query-handler';
import { logger } from '../utils/logger';
import { Context } from '../graphql/resolvers';

export class GraphQLServer {
  private server: ApolloServer<Context>;
  private queryHandler: QueryHandler;

  constructor(queryHandler: QueryHandler) {
    this.queryHandler = queryHandler;
    this.server = new ApolloServer<Context>({
      schema,
      introspection: process.env.NODE_ENV !== 'production',
      plugins: [
        {
          async requestDidStart() {
            return {
              async didResolveOperation(requestContext: any) {
                logger.info('GraphQL Operation', {
                  operationName: requestContext.request.operationName,
                  query: requestContext.request.query
                });
              },
              async didEncounterErrors(requestContext: any) {
                logger.error('GraphQL Errors', {
                  errors: requestContext.errors?.map((error: any) => ({
                    message: error.message,
                    path: error.path,
                    extensions: error.extensions
                  }))
                });
              }
            };
          }
        }
      ]
    });
  }

  async start(port: number = 4000): Promise<void> {
    try {
      const { url } = await startStandaloneServer(this.server, {
        listen: { port },
        context: async (): Promise<Context> => ({
          queryHandler: this.queryHandler,
        }),
      });

      logger.info(`GraphQL server ready at ${url}`);
    } catch (error) {
      logger.error('Failed to start GraphQL server', { 
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
      throw error;
    }
  }

  async stop(): Promise<void> {
    try {
      await this.server.stop();
      logger.info('GraphQL server stopped');
    } catch (error) {
      logger.error('Error stopping GraphQL server', { 
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
      throw error;
    }
  }
}