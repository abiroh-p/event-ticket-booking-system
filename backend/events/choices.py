from django.db import models


class EventCategory(models.TextChoices):
    CONCERT = "concert", "Concert"
    CONFERENCE = "conference", "Conference"
    SPORTS = "sports", "Sports"
    THEATRE = "theatre", "Theatre"
    OTHER = "other", "Other"
