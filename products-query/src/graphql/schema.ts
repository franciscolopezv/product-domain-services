import { buildSubgraphSchema } from '@apollo/subgraph';
import { gql } from 'graphql-tag';
import { resolvers } from './resolvers';

export const typeDefs = gql`
  type Product @key(fields: "id") {
    id: ID!
    name: String
    description: String
  }

  type Query {
    product(id: ID!): Product
  }
`;

export const schema = buildSubgraphSchema({
  typeDefs,
  resolvers: resolvers as any,
});