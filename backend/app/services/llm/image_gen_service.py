"""Workspace Image Generation service supporting OpenAI, Automatic1111, and Pollinations."""

from dataclasses import dataclass
from urllib.parse import quote
from uuid import UUID

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import BadRequestException
from app.core.security import decrypt_secret
from app.db.models import Organization


@dataclass(frozen=True)
class ImageGenerationResult:
    """Generated image markdown output paired with provider telemetry."""

    markdown_content: str
    provider: str
    model: str
    image_url: str | None = None


class ImageGenerationService:
    """Executes image generation using the organization's configured provider."""

    def __init__(self, db: Session) -> None:
        self._db = db

    async def generate(self, *, organization_id: UUID, prompt: str) -> ImageGenerationResult:
        """Generate an image for prompt and return clean Markdown embed."""
        org = self._db.execute(
            select(Organization).where(Organization.id == organization_id)
        ).scalar_one_or_none()
        raw_img = dict((org.settings_json or {}).get("image_generation") or {}) if org else {}
        enabled = bool(raw_img.get("enabled", False))
        provider = str(raw_img.get("provider") or "none")
        model = str(raw_img.get("model") or "dall-e-3")
        size = str(raw_img.get("default_size") or "1024x1024")
        base_url = str(raw_img.get("base_url") or "").strip().rstrip("/")
        api_key = decrypt_secret(raw_img.get("encrypted_api_key"))

        if not enabled or provider == "none":
            raise BadRequestException(
                "Image Generation is not enabled. Configure it in Admin -> Image Generation."
            )

        if provider == "pollinations":
            encoded = quote(prompt.strip()[:400])
            w, _, h = size.partition("x")
            img_url = (
                f"https://image.pollinations.ai/prompt/{encoded}"
                f"?width={w or 1024}&height={h or 1024}&nologo=true"
            )
            md = (
                f"Generated image for prompt: *{prompt.strip()}*\n\n"
                f"![{prompt.strip()[:80]}]({img_url})"
            )
            return ImageGenerationResult(
                markdown_content=md, provider="pollinations", model="flux", image_url=img_url
            )

        if provider == "automatic1111":
            target = base_url or "http://localhost:7860"
            w, _, h = size.partition("x")
            async with httpx.AsyncClient(timeout=60.0) as client:
                resp = await client.post(
                    f"{target}/sdapi/v1/txt2img",
                    json={
                        "prompt": prompt,
                        "width": int(w or 512),
                        "height": int(h or 512),
                        "steps": 20,
                    },
                )
                resp.raise_for_status()
                images = resp.json().get("images") or []
            if not images:
                raise BadRequestException("Automatic1111 returned no generated images.")
            data_uri = f"data:image/png;base64,{images[0]}"
            md = f"Generated local image for: *{prompt.strip()}*\n\n![Generated Image]({data_uri})"
            return ImageGenerationResult(
                markdown_content=md, provider="automatic1111", model=model or "sd"
            )

        if not api_key:
            raise BadRequestException("Missing API key in Admin -> Image Generation.")
        endpoint = (base_url or "https://api.openai.com/v1") + "/images/generations"
        async with httpx.AsyncClient(timeout=60.0) as client:
            resp = await client.post(
                endpoint,
                headers={"Authorization": f"Bearer {api_key}"},
                json={"model": model, "prompt": prompt, "size": size, "n": 1},
            )
            resp.raise_for_status()
            items = resp.json().get("data") or []
        if not items:
            raise BadRequestException("Image provider returned empty response.")
        img_url = items[0].get("url")
        b64 = items[0].get("b64_json")
        src = img_url or (f"data:image/png;base64,{b64}" if b64 else "")
        md = f"Generated image for: *{prompt.strip()}*\n\n![Generated Image]({src})"
        return ImageGenerationResult(
            markdown_content=md, provider=provider, model=model, image_url=img_url
        )
