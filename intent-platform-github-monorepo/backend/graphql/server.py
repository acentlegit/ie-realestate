
from ariadne import QueryType,make_executable_schema
from ariadne.asgi import GraphQL
from db.database import engine

type_defs="""
type Property{property_id:String,status:String}
type Query{properties:[Property]}
"""
query=QueryType()

@query.field("properties")
def r(_,i):
    return engine.execute("select property_id,status from property_projection").fetchall()

schema=make_executable_schema(type_defs,query)
graphql_app=GraphQL(schema)
