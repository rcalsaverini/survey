# Cloudflare Worker - stub (to be implemented)
from js import Response


async def on_fetch(request, env):
    return Response.new("Not implemented", status=501)
