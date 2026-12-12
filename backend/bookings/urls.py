from django.urls import path

from bookings.views import (
    BookingCancelView,
    BookingHistoryView,
)

urlpatterns = [
    path(
        "bookings/me",
        BookingHistoryView.as_view(),
        name="booking-history",
    ),
    path(
        "bookings/<int:pk>/cancel",
        BookingCancelView.as_view(),
        name="booking-cancel",
    ),
]
