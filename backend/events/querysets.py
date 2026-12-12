from django.db import models
from django.utils import timezone


class EventQuerySet(models.QuerySet):
    def upcoming(self):
        return self.filter(starts_at__gt=timezone.now()).order_by("starts_at", "id")
