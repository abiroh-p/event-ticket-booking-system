from django.urls import path

from bookings.views import BookingHistoryView

urlpatterns = [
    path(
        "bookings/me",
        BookingHistoryView.as_view(),
        name="booking-history",
    ),
]
